# Plan: sign in with Face ID (passkeys)

Status: not started.

## Goal
Tap "Sign in", look at your phone, and you can edit. Visitors can still browse.
No fees: passkeys are built into phones and browsers.

## How it will work
- **First time:** open the site, choose "Set up Face ID", enter your passcode once. This registers a passkey.
- **After that:** "Sign in with Face ID". The device stays signed in for 90 days.
- **Backup:** the passcode still works if you lose your devices.

## Server (`server/`)
1. Add `@simplewebauthn/server`.
2. Add two tables to `schema.sql`:
   - `passkeys`: credential id, public key, counter, transports, device label, created date.
   - `sessions`: hashed session token, passkey id (deleted along with its passkey), expiry date.
3. Add endpoints under `/api/auth/`:
   - `register/options`, `register/verify`: **require the passcode**, so a stranger cannot register.
   - `login/options`, `login/verify`: create a session.
   - `session`: am I signed in?
   - `logout`.
4. Change `authorize()` in `index.js` to accept a valid session or the passcode.

Settings:
- Site ID `johndnovosel.com`, allowed origin `https://johndnovosel.com`.
- Require user verification (face, fingerprint or PIN).
- Challenges are single-use and expire after 5 minutes.
- Session cookie: `HttpOnly`, `Secure`, `SameSite=Strict`. Only a hash of the token is stored.
- Rate limit the login endpoints.

## App (`src/`)
1. Add `@simplewebauthn/browser`.
2. Replace `PasscodeDialog` with a sign-in dialog: "Sign in with Face ID", plus "Use passcode" and "Set up Face ID on this device".
3. In `hooks/useBooks.ts`, open that dialog on a 401. Stop saving the passcode in `localStorage`, and remove any copy already there.
4. Automatic cover lookups currently save only if a passcode is stored. Change that check to "signed in".

## Order of work
1. Back up the database (`~/books/backup.sh`).
2. Deploy the server. The passcode keeps working, so the current site is unaffected.
3. Check that the sign-in cookie passes through Netlify's `/api/*` proxy.
4. Deploy the app.

The server is deployed by copying `server/` to `~/books` on the droplet and running `docker compose up -d --build`. Pushing to GitHub does not update it. Keep `backup.sh` with Unix line endings.

## Testing
Passkeys are tied to the domain, so Face ID has to be tested on the live site, not on `localhost`.

- On your phone: register, sign out, sign in with Face ID, edit a book, reload.
- On a second device: sign in or register.
- Registering without the passcode is refused.
- Editing while signed out is refused.
- The passcode fallback works.

## Removing a lost device
Delete its row from `passkeys`; its sessions go with it. If the passcode was stored or shared there, change it too.
