# Hathkikala – Email Verification Setup & Deployment Guide

This guide covers setting up Google Sheets, Google Apps Script (`hathkikalashop@gmail.com`), backend environment variables, and deploying the email verification feature.

---

## 1. Google Sheets Setup (Optional Signup Log)

1. Sign in to Google Drive / Google Sheets using **`hathkikalashop@gmail.com`**.
2. Create a new Google Sheet named: **`Hathkikala User Registrations`**.
3. In Row 1 of the first sheet (also named `Hathkikala User Registrations`, or the script will auto-create/update it), add these column headers:
   - `A1`: `Name`
   - `B1`: `Email`
   - `C1`: `Verification Code`
   - `D1`: `Expires At`
   - `E1`: `Registration Date`
   - `F1`: `Status`
4. Keep MongoDB as the primary user store; Google Sheets stores the 6-digit verification code (`Pending` on signup, updated to `USED` and `Verified` once the user submits the code on the website).

---

## 2. Google Apps Script Setup & Deployment

1. Open the **`Hathkikala User Registrations`** Google Sheet as `hathkikalashop@gmail.com`.
2. Go to **Extensions → Apps Script**.
3. Replace the default `Code.gs` contents with [`Backend/google-apps-script/Code.gs`](./Backend/google-apps-script/Code.gs).
4. Save the project (e.g., `Hathkikala Email Verification`).
5. Generate a strong random shared secret (32+ bytes hex, e.g., `openssl rand -hex 32` or Node `crypto.randomBytes(32).toString('hex')`).
6. In the Apps Script editor, go to **Project Settings (gear icon) → Script Properties → Add script property**:
   - **Property**: `GOOGLE_APPS_SCRIPT_SECRET`
   - **Value**: `<your-strong-random-secret>`
   *(Optional: if you created a standalone Apps Script project not bound to the Google Sheet, also add `SPREADSHEET_ID` with the Sheet's ID from its URL.)*
7. Click **Deploy → New deployment**:
   - **Select type**: `Web app`
   - **Description**: `Hathkikala Email Verification v1`
   - **Execute as**: `Me (hathkikalashop@gmail.com)`
   - **Who has access**: `Anyone`
8. Click **Deploy** and grant Gmail / Google Sheets permissions for `hathkikalashop@gmail.com` when prompted.
9. Copy the deployed **Web app URL** (`https://script.google.com/macros/s/.../exec`).

> **Important Quota & Security Notes:**
> - Free Gmail accounts via `GmailApp` have a daily sending quota (~100 emails/day for `@gmail.com`, ~1,500/day for Google Workspace). `Code.gs` checks `MailApp.getRemainingDailyQuota()` and returns `QUOTA_EXCEEDED` cleanly so the backend never crashes or falsely verifies users.
> - Never expose `GOOGLE_APPS_SCRIPT_SECRET` or `GOOGLE_APPS_SCRIPT_URL` in Frontend code.

---

## 3. Backend Environment Variables

Add these variables to **Railway → Backend Service → Variables** (and `Backend/.env` locally):

```env
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_APPS_SCRIPT_SECRET=YOUR_STRONG_RANDOM_SECRET
FRONTEND_URL=https://hathkikala-lwdc.vercel.app
```

---

## 4. API Endpoints Summary

| Method | Path | Purpose | Rate Limited |
|---|---|---|---|
| `POST` | `/api/auth/register` | Validates input, hashes password, stores SHA-256 hashed 30-min token, sends verification email via Apps Script | Yes (10 req / 15 min / IP) |
| `POST` / `GET` | `/api/auth/verify-email` | Hashes incoming token, validates expiry & single-use, marks `isEmailVerified = true`, invalidates token | — |
| `POST` | `/api/auth/resend-verification` | Rejects already-verified/missing users, rotates token (invalidates old token), sets fresh 30-min expiry, resends via Apps Script | Yes (3 req / 15 min / IP+email) |
| `POST` | `/api/auth/login` | Verifies password and rejects unverified accounts with `403` (`EMAIL_NOT_VERIFIED`) | — |

---

## 5. Deployment Steps

1. Deploy the Google Apps Script Web App (`hathkikalashop@gmail.com`) and configure `GOOGLE_APPS_SCRIPT_SECRET` in Script Properties.
2. Set `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SECRET`, `FRONTEND_URL`, and a valid `MONGO_URI` in Railway environment variables for the Backend.
3. Push changes to GitHub; Railway builds (`npm run build` -> `npm start`) and Vercel builds (`vite build`) automatically.
4. Note: Existing unverified accounts created before this change will be asked to verify their email on login (seed script accounts `admin@hathkikala.com` and `customer@hathkikala.com` are marked `isEmailVerified: true`).

