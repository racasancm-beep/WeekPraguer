# MyGenie Key Rotation & Secret Hygiene Policy

## 1. Recurring Rotation Schedule (Every 6 Months)
Static secrets do **not** rotate automatically. Rotate them every **6 months** (an automated reminder is scheduled via `0 9 20 */6 *`):

- `NEXTAUTH_SECRET` *(Note: rotating this invalidates active user sessions and requires users to sign in again once.)*
- `RESEND_API_KEY`
- `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`
- `CLOUDFLARE_API_TOKEN`
- `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET`
- `GOOGLE_MAPS_SERVER_API_KEY` / `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` *(only if exposed or compromised)*

## 2. Zero-Downtime Rotation Order
Always rotate in this exact order so live traffic never fails:
1. **Create** the new key/token in the provider dashboard (do **not** delete the old one yet).
2. **Update** the environment variable in **Vercel → `week-praguer` → Settings → Environment Variables** (Production, Preview, Development) and in local `.env`.
3. **Redeploy** in Vercel (uncheck *Use existing Build Cache* if updating a `NEXT_PUBLIC_*` variable).
4. **Verify** the live endpoint works with the new key.
5. **Revoke / Delete** the old key in the provider dashboard.

## 3. Cloudflare API Token Policy
When creating or rotating tokens at `https://dash.cloudflare.com/profile/api-tokens`:
- **Explicit TTL / Expiration:** Always set a **6–12 month** expiration date (never leave tokens without an expiration).
- **Least-Privilege Scope:** Grant only the exact permission and account needed (for example, `Account → D1:Edit` on `Weekpraguer@gmail.com's Account` only).

## 4. Dynamic / Auto-Expiring Credentials (No Manual Rotation Needed)
- **Apple Sign In JWT:** Generated dynamically from `APPLE_PRIVATE_KEY` (`lib/oauth-helpers.ts`) and refreshed automatically every 150 days (before Apple's 180-day limit).
- **Turnstile / OTP / Password Reset / OAuth Intent Tokens:** Short-lived per-request or single-use tokens.
