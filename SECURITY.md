# Security checklist

Nutes Kartel treats every user as hostile. The code enforces access on the server (RLS, SECURITY
DEFINER functions, edge functions); the settings below live in dashboards and must be checked by
hand. Re-check them whenever the project, domain or keys change.

## Supabase Auth (Dashboard → Authentication)

- [ ] **Email confirmation on**: Sign In / Providers → Email → *Confirm email* enabled.
- [ ] **Secure email change on**: *Secure email change* enabled (both old and new address must confirm).
- [ ] **Anonymous sign-ins off**: Sign In / Providers → *Allow anonymous sign-ins* disabled.
- [ ] **Login code expiry about 10 minutes**: Email provider → *Email OTP expiration* = 600 seconds.
- [ ] **Auth rate limits set**: Rate Limits → emails sent per hour, OTP / token verifications and
      sign-ups per 5 minutes per IP. The app's 60-second "send code" cooldown is only a browser
      courtesy and can be skipped by an attacker.
- [ ] **Custom SMTP sender**: Emails → SMTP Settings → your own domain sender (the built-in sender is
      heavily rate-limited and often lands in spam on college mail).
- [ ] **Access-token expiry about 10 minutes**: Settings → JWT expiry = 600 seconds (shortens how long a
      stolen token or a kicked device keeps working).
- [ ] **Before User Created hook on**: Hooks → Postgres → `public.hook_before_user_created`.
- [ ] **URL configuration**: Site URL = the live site (https://…); Redirect URLs list only your real
      origins (needed for Microsoft sign-in).
- [ ] **Microsoft (Azure) provider**, if used: locked to Bennett's tenant.

## Supabase database and API

- [ ] **Migrations applied in order**, through the newest file in `supabase/migrations/`.
- [ ] **pg_graphql off if unused**: Database → Extensions → disable `pg_graphql` (the app only uses
      PostgREST and RPC).
- [ ] **No public functions for anon**: after 0014, `select proname from pg_proc p join pg_namespace n on
      n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE');`
      returns no rows.
- [ ] **RLS on every table** in `public` (Table Editor shows "RLS enabled").

## Edge functions (Dashboard → Edge Functions → Secrets)

- [ ] **ALLOWED_ORIGINS** = the site's origins, comma-separated, no trailing slash
      (e.g. `https://www.nuteskartel.site,https://thecarrabianlad.github.io`). Unset means every browser
      call is refused.
- [ ] **RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET**: `rzp_test_…` keys take no real money and accept public
      test cards, so anyone could unlock passes for free; use `rzp_live_…` keys only once KYC is done and
      `PAY_MODE` is `'razorpay'`. Never commit them (`.env` is git-ignored).
- [ ] **GEMINI_API_KEY**: free tier has low per-minute and per-day limits; watch usage in Google AI
      Studio and set a budget/quota alert. `nuto-chat` has no per-user rate limit yet.
- [ ] Functions redeployed after any change in `supabase/functions/`.

## Payments

- [ ] `PAY_MODE` in `js/config.js` matches reality (`'upi'` now, `'razorpay'` after KYC).
- [ ] UPI approvers (`public.approvers`) are only people who can see the UPI account's history.
- [ ] Before approving a UPI request, match the UTR, the amount received and the `NK <enrollment> …`
      note in the UPI app.

## Repository

- [ ] Repo contains no paid content: `supabase/seed*.sql` and `assets/demo-content.json` are git-ignored
      and kept in a private store (see README → Course content).
- [ ] No `.env` or keys committed. If a secret ever was, rotate it: removing it from git is not enough.
- [ ] Old history still holds the content and older files. To publish without history, create a fresh
      repository (see below).

### Publishing a fresh repository without history

```bash
# in a NEW empty folder, from a clean copy of the current files (no .git)
git init -b main
git add -A          # .gitignore keeps seeds, demo-content.json, .env and .claude/ out
git status          # check nothing private is listed
git commit -m "Nutes Kartel"
git remote add origin https://github.com/<owner>/<new-repo>.git
git push -u origin main
```

Then enable GitHub Pages on the new repository (Settings → Pages → Deploy from branch → `main` / root),
keep or re-add the `CNAME` file, make the old repository private or delete it, and update:

- Supabase → Authentication → URL Configuration: **Site URL** and **Redirect URLs** to the new address.
- Edge-function secret **ALLOWED_ORIGINS** to the new origin(s).
- `connect-src` in the CSP is unaffected (it names the Supabase project, not the site).
