import {setGlobalOptions} from "firebase-functions";
import {onRequest} from "firebase-functions/v2/https";
import {initializeApp, getApps} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {FieldValue, getFirestore} from "firebase-admin/firestore";

setGlobalOptions({maxInstances: 10});

if (getApps().length === 0) {
  initializeApp();
}

const adminAuth = getAuth();
const adminDb = getFirestore();

async function verifyAdminCaller(authHeader: string | undefined) {
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) throw new Error("UNAUTHENTICATED");

  const decoded = await adminAuth.verifyIdToken(token, true);
  const hasClaim =
    decoded.admin === true ||
    decoded.role === "admin" ||
    decoded.role === "super_admin";

  const allowSnap = await adminDb.collection("adminUsers").doc(decoded.uid).get();
  const allowData = allowSnap.exists ? allowSnap.data() : null;
  const isAllowlisted = Boolean(allowData && allowData.active === true);

  if (!hasClaim && !isAllowlisted) {
    throw new Error("FORBIDDEN");
  }

  return {
    uid: decoded.uid,
    email: decoded.email || allowData?.email || "admin",
    role: decoded.role === "super_admin" || allowData?.role === "super_admin" ?
      "super_admin" :
      "admin",
  };
}

export const adminControlApi = onRequest({cors: true}, async (req, res) => {
  try {
    const caller = await verifyAdminCaller(req.headers.authorization);

    if (req.method === "GET") {
      const action = String(req.query.action || "verify");
      if (action === "verify") {
        res.status(200).json({isAdmin: true, ...caller});
        return;
      }
      if (action === "listAuthUsers") {
        const list = await adminAuth.listUsers(1000);
        const users: Record<string, unknown> = {};
        for (const u of list.users) {
          users[u.uid] = {
            emailVerified: u.emailVerified,
            lastSignInTime: u.metadata.lastSignInTime,
            disabled: u.disabled,
            providerId: u.providerData?.[0]?.providerId || "password",
          };
        }
        res.status(200).json({users});
        return;
      }
      res.status(400).json({error: "Unknown GET action"});
      return;
    }

    if (req.method === "POST") {
      const body = req.body || {};
      const action = String(body.action || "");

      if (action === "updateUser") {
        const targetUid = String(body.uid || "").trim();
        if (!targetUid) {
          res.status(400).json({error: "Target uid required"});
          return;
        }
        const updates: Record<string, unknown> = {
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (typeof body.fullName === "string" && body.fullName.trim()) {
          updates.fullName = body.fullName.trim().slice(0, 120);
        }
        if (body.phoneNumber !== undefined) {
          updates.phoneNumber = body.phoneNumber ?
            String(body.phoneNumber).trim().slice(0, 30) :
            null;
        }
        if (body.status && ["active", "deactivated", "suspended"].includes(body.status)) {
          updates.status = body.status;
          await adminAuth.updateUser(targetUid, {disabled: body.status !== "active"});
        }
        await adminDb.collection("users").doc(targetUid).set(updates, {merge: true});
        await adminDb.collection("activityLogs").add({
          adminId: caller.uid,
          adminEmail: caller.email,
          action: body.status === "suspended" ? "USER_SUSPENDED" : "USER_UPDATED",
          targetType: "user",
          targetId: targetUid,
          metadata: {status: body.status || null},
          createdAt: FieldValue.serverTimestamp(),
        });
        res.status(200).json({ok: true});
        return;
      }

      if (action === "deleteUser") {
        const targetUid = String(body.uid || "").trim();
        if (!targetUid || targetUid === caller.uid) {
          res.status(400).json({error: "Invalid target uid"});
          return;
        }
        const docsSnap = await adminDb.collection("documents").where("userId", "==", targetUid).get();
        const batch = adminDb.batch();
        docsSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(adminDb.collection("users").doc(targetUid));
        await batch.commit();
        await adminAuth.deleteUser(targetUid).catch(() => undefined);
        await adminDb.collection("activityLogs").add({
          adminId: caller.uid,
          adminEmail: caller.email,
          action: "USER_DELETED",
          targetType: "user",
          targetId: targetUid,
          metadata: {deletedDocuments: docsSnap.size},
          createdAt: FieldValue.serverTimestamp(),
        });
        res.status(200).json({ok: true});
        return;
      }

      res.status(400).json({error: "Unknown POST action"});
      return;
    }

    res.status(405).json({error: "Method not allowed"});
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "ERROR";
    if (msg === "UNAUTHENTICATED") {
      res.status(401).json({error: "Missing or invalid token"});
      return;
    }
    if (msg === "FORBIDDEN") {
      res.status(403).json({error: "Administrator privileges required"});
      return;
    }
    res.status(500).json({error: msg});
  }
});
