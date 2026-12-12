# CareerLens AI — Admin Dashboard Setup & Deployment Guide

This guide explains how to deploy the Firestore security rules, provision your first administrator securely, configure environment variables, and deploy to Vercel.

---

## 1. Environment Variables

### Client Environment Variables (`VITE_*` — safe for browser)
Already configured in `.env.local` and Vercel Project Settings:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID` (optional)
- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET`

### Server-Only Environment Variables (Vercel Serverless `/api/admin`)
**NEVER prefix these with `VITE_`.** Add them in **Vercel → Project Settings → Environment Variables** (Production & Preview):

Option A (3 individual variables from your Firebase Service Account JSON):
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY` (keep the `\n` line breaks or wrap in quotes)

Option B (single JSON string):
- `FIREBASE_SERVICE_ACCOUNT_JSON` (entire contents of the Firebase service-account JSON)

To generate a service account key:
1. Open **Firebase Console → Project settings → Service accounts**.
2. Click **Generate new private key** and download the JSON file locally (do **not** commit it to Git).

---

## 2. Deploy Firestore Security Rules & Composite Indexes

Publish the updated rules and indexes to Firebase project `career-lens-80f51`:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

Or manually in Firebase Console:
1. Copy the contents of `firestore.rules` into **Firestore Database → Rules** and click **Publish**.
2. Create any composite indexes prompted in browser console errors or deploy `firestore.indexes.json` via Firebase CLI.

---

## 3. Securely Provision Your First Administrator

There is intentionally **no public admin registration page** and users cannot self-promote in Firestore (`adminUsers` denies all client writes).

### Method A: Automated Provisioning Script (Recommended)
1. First, create the admin user account in **Firebase Console → Authentication → Users → Add user** (using Email & Password).
2. Run the bootstrap script locally with your downloaded service-account JSON:

```bash
node scripts/bootstrap-admin.mjs --email your-admin@example.com --service-account ./path-to-service-account.json --role super_admin
```

This script:
- Sets Firebase Auth custom claims `{ admin: true, role: "super_admin" }`.
- Creates `adminUsers/{uid}` with `active: true`.
- Records the provisioning action in `activityLogs`.

3. Delete the local service-account JSON file or store it outside the repository.
4. Visit `https://career-lens-omega.vercel.app/admin` and sign in with that email and password.

### Method B: Firebase Console Allowlist (No Script Needed)
1. Create the admin user in **Firebase Console → Authentication → Users** and copy their **User UID**.
2. In **Firestore Database**, create collection `adminUsers` with document ID equal to that **User UID**:
   ```json
   {
     "uid": "<USER_UID>",
     "email": "your-admin@example.com",
     "fullName": "Platform Admin",
     "role": "super_admin",
     "active": true
   }
   ```
3. Sign in at `/admin`.

---

## 4. Cloudinary Upload Security

The Feedback Modal uses the unsigned preset `VITE_CLOUDINARY_UPLOAD_PRESET` (`career_lens_profile`) to upload optional user screenshots.
In **Cloudinary Console → Settings → Upload → Upload presets**:
- Restrict allowed formats to `jpg, jpeg, png, webp`.
- Set max file size to `5 MB`.
- Enable auto-moderation / malware scanning if available on your Cloudinary plan.

---

## 5. Optional: Firebase Cloud Functions Backend

If your Firebase project is on the Blaze plan and you prefer Cloud Functions over Vercel `/api/admin`:
```bash
cd functions
npm install
npm run build
firebase deploy --only functions
```

---

## 6. Deploy to Vercel

1. Ensure `vercel.json` is committed (already configured so `/api/*` bypasses the SPA rewrite while `/admin` and `/admin/*` load `index.html`).
2. Add the server-side `FIREBASE_*` variables in **Vercel → Settings → Environment Variables**.
3. Push to `main` (or run `vercel --prod`).
4. Verify:
   - User portal at `/` (and floating **Feedback** button + **Announcements** banner on Dashboard).
   - Admin login at `/admin` (non-admin accounts are denied).
