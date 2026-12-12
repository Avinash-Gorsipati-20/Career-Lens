#!/usr/bin/env node
/**
 * Secure Initial Administrator Provisioning Script for CareerLens AI
 *
 * Usage:
 *   node scripts/bootstrap-admin.mjs --email admin@example.com --service-account ./service-account.json [--role super_admin]
 *
 * Or with GOOGLE_APPLICATION_CREDENTIALS set:
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\service-account.json
 *   node scripts/bootstrap-admin.mjs --email admin@example.com
 *
 * IMPORTANT: Never commit service-account JSON files to git or expose them in VITE_* env vars.
 */

import fs from 'node:fs';
import path from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function getArg(name) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

const email = getArg('email')?.trim().toLowerCase();
const role = getArg('role') === 'admin' ? 'admin' : 'super_admin';
const saPath = getArg('service-account') || process.env.GOOGLE_APPLICATION_CREDENTIALS;

if (!email) {
  console.error('Error: --email <admin-email> is required.');
  process.exit(1);
}

if (!saPath || !fs.existsSync(saPath)) {
  console.error('Error: Provide a valid Firebase service account JSON via --service-account or GOOGLE_APPLICATION_CREDENTIALS.');
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(path.resolve(saPath), 'utf8'));
initializeApp({ credential: cert(serviceAccount) });

const auth = getAuth();
const db = getFirestore();

async function main() {
  const userRecord = await auth.getUserByEmail(email);

  await auth.setCustomUserClaims(userRecord.uid, {
    admin: true,
    role
  });

  await db.collection('adminUsers').doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      email: userRecord.email || email,
      fullName: userRecord.displayName || email.split('@')[0],
      role,
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: 'bootstrap-script'
    },
    { merge: true }
  );

  await db.collection('activityLogs').add({
    adminId: userRecord.uid,
    adminEmail: userRecord.email || email,
    action: 'ADMIN_ACCESS_UPDATED',
    targetType: 'admin',
    targetId: userRecord.uid,
    metadata: { role, source: 'bootstrap-script', active: true },
    createdAt: FieldValue.serverTimestamp()
  });

  console.log(`Success: Provisioned ${role} privileges for ${email} (UID: ${userRecord.uid}).`);
  console.log('The user must sign out and sign back in (or refresh ID token) for custom claims to apply.');
}

main().catch(err => {
  console.error('Bootstrap failed:', err.message);
  process.exit(1);
});
