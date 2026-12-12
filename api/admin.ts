import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function initFirebaseAdmin() {
  if (getApps().length > 0) return getApps()[0];

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const parsed = JSON.parse(rawJson);
    return initializeApp({ credential: cert(parsed) });
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey })
    });
  }

  return null;
}

async function verifyAdminRequest(req: any) {
  const adminApp = initFirebaseAdmin();
  if (!adminApp) {
    return {
      ok: false as const,
      status: 503,
      code: 'BACKEND_NOT_CONFIGURED',
      error: 'Firebase Admin SDK credentials are not configured on the server.'
    };
  }

  const authHeader = String(req.headers?.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false as const, status: 401, code: 'UNAUTHENTICATED', error: 'Missing bearer token.' };
  }

  const adminAuth = getAuth(adminApp);
  const adminDb = getFirestore(adminApp);

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch {
    return { ok: false as const, status: 401, code: 'INVALID_TOKEN', error: 'Invalid or expired Firebase ID token.' };
  }

  const hasClaim =
    decoded.admin === true || decoded.role === 'admin' || decoded.role === 'super_admin';
  const allowDoc = await adminDb.collection('adminUsers').doc(decoded.uid).get();
  const allowData = allowDoc.exists ? allowDoc.data() : null;
  const isAllowlisted = Boolean(allowData && allowData.active === true);

  if (!hasClaim && !isAllowlisted) {
    return {
      ok: false as const,
      status: 403,
      code: 'FORBIDDEN',
      error: 'Administrator privileges are required.'
    };
  }

  const role: 'super_admin' | 'admin' =
    decoded.role === 'super_admin' || allowData?.role === 'super_admin' ? 'super_admin' : 'admin';

  return {
    ok: true as const,
    uid: decoded.uid,
    email: decoded.email || allowData?.email || 'admin',
    role,
    adminAuth,
    adminDb
  };
}

async function writeAuditLog(
  adminDb: ReturnType<typeof getFirestore>,
  adminId: string,
  adminEmail: string,
  action: string,
  targetType: string,
  targetId: string | null,
  metadata: Record<string, unknown> = {}
) {
  await adminDb.collection('activityLogs').add({
    adminId,
    adminEmail,
    action,
    targetType,
    targetId,
    metadata,
    createdAt: FieldValue.serverTimestamp()
  });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');

  const verified = await verifyAdminRequest(req);
  if (!verified.ok) {
    return res.status(verified.status).json({ error: verified.error, code: verified.code });
  }

  const { adminAuth, adminDb, uid: adminId, email: adminEmail, role } = verified;

  try {
    if (req.method === 'GET') {
      const action = String(req.query?.action || 'verify');

      if (action === 'verify') {
        return res.status(200).json({ isAdmin: true, uid: adminId, email: adminEmail, role });
      }

      if (action === 'listAuthUsers') {
        const listResult = await adminAuth.listUsers(1000);
        const usersMap: Record<
          string,
          { emailVerified: boolean; lastSignInTime?: string; disabled: boolean; providerId?: string }
        > = {};

        for (const u of listResult.users) {
          usersMap[u.uid] = {
            emailVerified: u.emailVerified,
            lastSignInTime: u.metadata.lastSignInTime,
            disabled: u.disabled,
            providerId: u.providerData?.[0]?.providerId || 'password'
          };
        }

        return res.status(200).json({ users: usersMap });
      }

      return res.status(400).json({ error: 'Unknown GET action.' });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const action = String(body.action || '');

      if (action === 'updateUser') {
        const targetUid = String(body.uid || '').trim();
        if (!targetUid) return res.status(400).json({ error: 'Target uid is required.' });

        const updates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
        if (typeof body.fullName === 'string' && body.fullName.trim().length > 0) {
          updates.fullName = body.fullName.trim().slice(0, 120);
        }
        if (body.phoneNumber !== undefined) {
          updates.phoneNumber = body.phoneNumber ? String(body.phoneNumber).trim().slice(0, 30) : null;
        }
        if (body.status && ['active', 'deactivated', 'suspended'].includes(body.status)) {
          if (targetUid === adminId && body.status !== 'active') {
            return res.status(400).json({ error: 'Administrators cannot suspend or deactivate their own active session.' });
          }
          updates.status = body.status;
          await adminAuth.updateUser(targetUid, { disabled: body.status !== 'active' }).catch(() => undefined);
        }

        await adminDb.collection('users').doc(targetUid).set(updates, { merge: true });

        const auditAction =
          body.status === 'suspended'
            ? 'USER_SUSPENDED'
            : body.status === 'deactivated'
              ? 'USER_DEACTIVATED'
              : body.status === 'active'
                ? 'USER_ACTIVATED'
                : 'USER_UPDATED';

        await writeAuditLog(adminDb, adminId, adminEmail, auditAction, 'user', targetUid, {
          updatedFields: Object.keys(updates).filter(k => k !== 'updatedAt')
        });

        return res.status(200).json({ ok: true });
      }

      if (action === 'deleteUser') {
        const targetUid = String(body.uid || '').trim();
        if (!targetUid) return res.status(400).json({ error: 'Target uid is required.' });
        if (targetUid === adminId) {
          return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
        }

        const docsSnap = await adminDb.collection('documents').where('userId', '==', targetUid).get();
        const batch = adminDb.batch();
        docsSnap.docs.forEach(docSnap => batch.delete(docSnap.ref));
        batch.delete(adminDb.collection('users').doc(targetUid));
        await batch.commit();

        await adminAuth.deleteUser(targetUid).catch(() => undefined);
        await writeAuditLog(adminDb, adminId, adminEmail, 'USER_DELETED', 'user', targetUid, {
          deletedDocuments: docsSnap.size
        });

        return res.status(200).json({ ok: true });
      }

      if (action === 'manageAdminAccess') {
        if (role !== 'super_admin') {
          return res.status(403).json({ error: 'Only super_admin can grant or revoke admin access.' });
        }

        const targetEmail = String(body.email || '').trim().toLowerCase();
        const active = Boolean(body.active);
        const targetRole = body.role === 'super_admin' ? 'super_admin' : 'admin';

        if (!targetEmail) return res.status(400).json({ error: 'Email is required.' });

        const userRecord = await adminAuth.getUserByEmail(targetEmail);
        if (userRecord.uid === adminId && !active) {
          return res.status(400).json({ error: 'You cannot revoke your own super_admin privileges.' });
        }

        await adminAuth.setCustomUserClaims(
          userRecord.uid,
          active ? { admin: true, role: targetRole } : { admin: false, role: null }
        );

        await adminDb.collection('adminUsers').doc(userRecord.uid).set(
          {
            uid: userRecord.uid,
            email: userRecord.email || targetEmail,
            fullName: userRecord.displayName || targetEmail.split('@')[0],
            role: targetRole,
            active,
            updatedAt: FieldValue.serverTimestamp(),
            createdBy: adminEmail
          },
          { merge: true }
        );

        await writeAuditLog(adminDb, adminId, adminEmail, 'ADMIN_ACCESS_UPDATED', 'admin', userRecord.uid, {
          targetEmail,
          active,
          targetRole
        });

        return res.status(200).json({ ok: true, uid: userRecord.uid });
      }

      return res.status(400).json({ error: 'Unknown POST action.' });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err: any) {
    console.error('Admin API error:', err);
    return res.status(500).json({ error: err?.message || 'Internal server error.' });
  }
}
