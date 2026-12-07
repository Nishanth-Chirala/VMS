# Smart Visitor Management System

Full-stack visitor management application built with React, Express, MongoDB, and Socket.IO. Visitors do not need an account; staff sign in with JWT.

## Features

- Staff authentication, password reset, and admin / employee / security roles.
- Verified employee self-registration with administrator approval.
- Account-free visitor registration with email OTP verification.
- Self-registration, one-use invitation links, and staff/security walk-in registration.
- Host approval/rejection and single-use, expiring QR pass tokens.
- Explicit check-in/check-out actions with atomic visit-state updates.
- Private Cloudinary uploads for visitor photos and ID proof.
- Email notifications, real-time staff updates, visit reports (PDF / Excel), and Excel visit import.
- Department and staff administration, dashboard analytics, and audit history.
- Manual visitor-record retention purge endpoint for administrators.

## Requirements

- Node.js 20+
- MongoDB (local or Atlas)
- Cloudinary account for private ID/photo upload
- Brevo API key and a verified sender address for email delivery

Copy `.env.example` to `.env` and set `MONGO_URI`, a random `JWT_SECRET` of at least 32 characters, `BREVO_API_KEY`, `MAIL_FROM`, and the Cloudinary settings. In development, when `BREVO_API_KEY` is not configured, email contents (including OTPs) are logged by the API.

## Run locally

From the project root:

```powershell
npm install
npm run seed -w server -- admin@example.com "StrongPassword10" "System Admin"
npm run dev
```

The React app is served at `http://localhost:5173`; the API is served at `http://localhost:3000`. The first command installs both workspace packages. To create the first administrator account, run the seed command once after configuring MongoDB. Do not commit `.env`.

## Staff account registration

Employees can request access from the staff sign-in page. They verify their work email, select an active department, and wait for an administrator to approve the request under **Staff**. Pending requests cannot sign in; rejected requests can be submitted again. Administrators continue to provision administrator and security accounts directly. Create the initial administrator with the seed command above.

Optional client overrides:

```text
# Put these in client/.env.local
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

## Deploy frontend and API

Deploy the client directory (`client`) to Vercel and the API to Render as separate services. The client includes a Vercel rewrite so React Router URLs (for example `/app/staff` or `/track/<token>`) load the SPA when opened or refreshed directly. Set these Vercel environment variables to the public Render service URL, then redeploy:

```text
VITE_API_URL=https://<render-service>.onrender.com/api
VITE_SOCKET_URL=https://<render-service>.onrender.com
```

Set `CLIENT_URL` on Render to the deployed Vercel origin (for example, `https://<vercel-project>.vercel.app`). The Render service only serves the API and Socket.IO; its root URL is not the frontend. The backend does not need the Vite client build.

Set `BREVO_API_KEY` on Render and set `MAIL_FROM` to a sender address verified in Brevo (optionally formatted as `Your App <verified@example.com>`). Email is sent using Brevo's HTTPS API, so the backend does not need SMTP ports.

## Visit lifecycle

`pending → approved | rejected`; an approved visit transitions to `checked_in → completed`. Pending or approved visits may be cancelled. A QR scan must explicitly specify `check_in` or `check_out`; the API checks the expected current state atomically, so retries and duplicate concurrent scans cannot check a visitor out accidentally.

Visitor and visit records are separate: contact details and private documents live on a visitor, while each appointment, host, status, and entry/exit event lives on its own visit. OTPs, invitation tokens, tracking links, and QR pass tokens are stored as hashes. Visitor tracking and pass links grant access without visitor accounts.

## Excel import

Admin imports accept `.xlsx` workbooks with a header row containing: `name`, `email`, `phone`, `host email`, `visit date`, and `purpose`. Dates should be valid Excel dates or parseable date strings. Imported visit records begin in `pending` state.

## API outline

- `/api/auth` — staff login, current user, password reset
- `/api/public` — hosts, public registration, email verification, tracking, pass view
- `/api/visits` — staff/walk-in registration, visitor records, approvals, cancellation, QR scan
- `/api/dashboard` — role-scoped dashboard data
- `/api/invitations` — staff-created expiring visitor invitations
- `/api/admin` — staff/departments, reports, import, activity, retention
- `/api/health` — API health check

## Operational notes

- MongoDB TTL indexes remove expired OTP, invitation, and pass documents; a server job expires past pending/approved visits every 15 minutes; tracking access expires after the configured TTL.
- Records are not deleted automatically. Admins may explicitly call `POST /api/admin/retention/purge` with a `retentionDays` value (minimum 30, default 365). Establish the organization’s legal retention period before using it.
- Cloudinary assets are uploaded with authenticated delivery; the API only returns document links to authorized staff. Keep Cloudinary credentials private.
- Keep API keys private, verify the sender domain, use HTTPS, maintain backups, use a strong JWT secret, and configure the reverse proxy appropriately in production. Review retention, privacy notices, and local regulations before collecting ID documents.
