# Pastor Mrs. Folashade Aderibigbe’s Birthday Thanksgiving

Responsive olive green and gold birthday invitation with guest registration, downloadable QR invitations, and an administrator check-in dashboard.

## Supabase setup

1. Create or select a Supabase project.
2. In the Supabase SQL editor, run `supabase/migrations/202612060001_guest_invitations.sql`.
3. Create the event administrator account in Supabase Auth. The account email must also appear in `ADMIN_EMAILS`.
4. Add the variables from `.env.example` to the Vercel project settings. `SUPABASE_SECRET_KEY` and `ADMIN_EMAILS` are server-only; never add the secret key to a `VITE_` variable.
5. Deploy the site to Vercel. The `/api` functions create invitations and perform authenticated, one-time check-in.

For local API development, use Vercel’s local runtime (`npx vercel dev`) with local environment variables. Plain `npm run dev` serves the Vite page only; it does not run the `/api` functions.

## Guest flow

Guests select **Accept Invite**, enter their name and email, and optionally add a phone number. The server stores the guest and creates a cryptographically random invitation token. The QR code contains only that token. The personalized invitation can be downloaded as an SVG image.

## Event-day check-in

Administrators open `/admin`, sign in with an allowlisted Supabase Auth account, and use the camera scanner or the guest list’s manual check-in button. The database function locks each invitation row and records the first check-in atomically, so a code cannot be checked in twice. The dashboard shows total registrations, checked-in guests, and guests yet to arrive.

## Local page preview

```sh
npm install
npm run dev
```

The guest submission and admin data require the Supabase and server environment variables above. The browser page does not report successful registration or verification while those services are unavailable.
