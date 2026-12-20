# Nutes Kartel

A paid study web app for B.Tech students, styled like a retro handheld RPG: topics are levels on a pixel world map (notes → flashcard checkpoint → quiz), with quiz battles, 3 daily questions, flashcard decks, a course planner and Nuto, a 3D guide chatbot on every tab.

Plain HTML, CSS and JavaScript modules. No build step. **Supabase** is the backend and database.

---

## Project structure

```
index.html                 markup only (gate screens, app shell, Nuto dock)
css/styles.css             all styles, one section per screen
js/
  config.js                ← put your Supabase URL + anon key here
  main.js                  entry: boots the backend, wires clicks/tabs, enters the app
  auth.js                  login → OTP → pay → one-device check (gate screens)
  state.js                 shared state, XP, saving progress, toasts
  router.js                tabs (#map, #planner, #daily, #battle, #cards, #trainee)
  ui.js                    shared widgets (answer buttons, flashcard, HP bar, header)
  chat.js                  Nuto's brain + chat dock (server AI → preview AI → offline answers)
  guide3d.js               the 3D Nuto model (Three.js)
  sprites.js, mapgen.js    pixel sprites and the generated world maps
  content/index.js         course store, filled after login from the backend (no notes in the code)
  blocks.js                turns note blocks into HTML / plain text
  views/                   one file per tab: map.js (+ level screen), planner.js, daily.js,
                           battle.js, cards.js, trainee.js
  backend/
    index.js               picks Supabase or demo, documents the backend interface
    supabase.js            the real backend
    local.js               demo backend (browser storage only)
supabase/
  migrations/              0001 login/devices, 0002 free plan, 0003 subject passes, 0004 course content
  seed*.sql                course content (NOT in this repo, see "Course content" below)
  functions/
    create-order/          starts a Razorpay payment for one subject's pass
    verify-payment/        checks Razorpay's signature, adds 14 days to that subject
    nuto-chat/             Nuto's AI replies (keeps the API key on the server)
```

## Two modes

| | Demo mode (default) | Supabase mode |
|---|---|---|
| Turn on | leave `SUPABASE_URL` empty in `js/config.js` | fill `SUPABASE_URL` + `SUPABASE_ANON_KEY` |
| Login | enrollment number only, no code. Demo pass: `E23CSEU0001` | enrollment number + a 6-digit code emailed to `enrollmentno@bennett.edu.in` |
| Payment | "Pay" button activates a pass instantly | Razorpay Checkout, verified on the server |
| One device per pass | only between tabs of one browser | enforced by the database for every device |
| Progress | this browser's localStorage | `progress` table, synced across logins |
| Nuto | offline answers (or Claude inside the claude.ai preview) | Gemini through the `nuto-chat` function |

## Free levels and Subject passes

Anyone who logs in with their enrollment number starts on the **free plan**: the first `FREE_LEVELS_PER_MODULE` levels (3 by default, in `js/config.js`) of every module, with battles, daily questions and flashcards drawn from those levels. The Gemini AI Nuto tutor is available to every signed-in user, including free-plan users. A **Subject pass** costs ₹19 and unlocks one subject for 14 days: every level, its boss and badge, its full flashcard deck and formula vault. Buying again while a pass is running adds 14 days after its current end. Trainees buy from the Unlock button on a subject's World map page, the Trainee tab, or any locked level. The display price lives in `js/config.js` (`PASS_PRICE_RUPEES`, `PASS_DAYS`); the real charge and length are the `SUBJECT_PRICE_PAISE` and `SUBJECT_PASS_DAYS` edge-function secrets. Old Semester passes in `public.passes` keep unlocking everything until they expire. With Supabase the server enforces it: `get_content()` only sends the notes of levels the trainee can open. `js/access.js` mirrors the rules for the interface.

## Connecting Supabase

1. **Create a project** at supabase.com.
2. **Database:** open SQL Editor, paste `supabase/migrations/0001_init.sql`, run it, then do the same with `0002_free_plan.sql`, `0003_subject_passes.sql` and `0004_content.sql`, then run the course content seed files (`seed.sql`, `seed_courses.sql`, `seed_pyqs.sql`) from the private content store (see "Course content" below). (With the Supabase CLI: `supabase link` then `supabase db push`.)
3. **Email login codes:** email sign-in is on by default. By default Supabase emails a *link*; to email a 6-digit *code* instead, open Authentication → Email Templates and put `{{ .Token }}` in **both** the "Magic link" template (returning trainees) and the "Confirm sign up" template (first-time trainees), for example:
   ```html
   <h2>Your Nutes Kartel login code</h2>
   <p>Enter this code to log in: <strong>{{ .Token }}</strong></p>
   ```
   Remove `{{ .ConfirmationURL }}` from those two templates so students get only the code.
4. **Your own email sender (needed before real students use it):** Supabase's built-in email sender is only for testing: it sends very few emails per hour and only to members of your Supabase team. Connect a custom SMTP service (Resend, Brevo, Amazon SES, Mailtrap and others work; several have free tiers) under Authentication → SMTP settings, then raise the email rate limit under Authentication → Rate limits.
5. **Shorter tokens (recommended):** in the project's JWT / session settings, set the access-token expiry to about 10 minutes. When a trainee logs in on a new device, the old device's sessions are revoked, but an access token stays valid until it expires. The database already refuses progress writes from the old device in the meantime.
6. **Edge functions:**
   ```bash
   supabase functions deploy create-order
   supabase functions deploy verify-payment
   supabase functions deploy nuto-chat
   supabase secrets set GEMINI_API_KEY=your-gemini-api-key
   # Set the existing payment secrets separately if you have not already:
   supabase secrets set COLLEGE_EMAIL_DOMAIN=bennett.edu.in RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx SUBJECT_PRICE_PAISE=1900 SUBJECT_PASS_DAYS=14
   ```
   Use Razorpay **test** keys until you go live. Make sure payments are set to auto-capture in the Razorpay dashboard.
7. **Front end:** put your project URL and anon (publishable) key in `js/config.js`. Both are safe in the browser; the service-role key and the Razorpay/Gemini secrets live only in the edge functions.
8. **Host the folder** on any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages). It must be served over http(s): ES modules don't load from `file://`, so double-clicking `index.html` shows a broken page. For local testing run `python3 serve.py` in this folder and open http://localhost:8765. Don't use the plain `python3 -m http.server`: it lets browsers keep old copies of the JavaScript, and after a `git pull` the page can mix old and new files and stop loading. On Netlify or Cloudflare Pages the `_headers` file does the same job.

**Testing without payments:** create a pass by hand in the SQL editor for your own enrollment number, then log in with it. Until step 4 is done, the built-in sender only emails members of your Supabase team, so invite your own Bennett email to the team first.
```sql
insert into public.passes (enrollment, name) values ('E23CSEU0001', 'Test Trainee');
```

## Microsoft sign-in (optional, off by default)

Login uses emailed codes by default (`LOGIN_METHOD: 'email'`). With `LOGIN_METHOD: 'microsoft'` in `js/config.js`, students tap **Sign in with Microsoft** and use their Bennett account; no email is sent. Two checks keep it to Bennett students with one account each:

1. The Supabase Azure provider's **Tenant URL** is Bennett's tenant (`https://login.microsoftonline.com/2c5bdaf4-8ff2-4bd9-bd54-7c50ab219590`), so only accounts Bennett manages can sign in.
2. `supabase/migrations/0005_bennett_only_signup.sql` adds a **Before User Created** Auth hook that refuses any email other than `<enrollment>@bennett.edu.in` and any second account for an email that already has one.

The app also checks the email after sign-in, and every database function still reads the enrollment number from the verified email. To use it, set up the Azure provider in Supabase first (client ID, secret, the tenant URL above).

## How login works (email codes)

1. The trainee enters only their enrollment number. The app turns it into their college email (`E23CSEU0001` → `e23cseu0001@bennett.edu.in`).
2. Supabase emails a 6-digit code to that address (one per 60 seconds by default). Only the owner of the college inbox can get in, so nobody can use someone else's enrollment number.
3. `my_pass` reads the enrollment number from the verified email (never from what the browser sends) and links the pass to the trainee's account.
4. No pass yet → the pay screen. `create-order` takes the enrollment number from the verified email, makes a Razorpay order, Checkout collects the payment, `verify-payment` checks Razorpay's signature (HMAC-SHA256 of `order_id|payment_id` with the key secret) and creates the pass.
5. `claim_device` stores this browser's device id as the only device for the pass, and every other session is signed out (`signOut({ scope: 'others' })`). The old device is told instantly through Realtime, or by its heartbeat within 25 seconds.
6. Every request sends the `x-device-id` header. The `progress` table's row-level security only accepts reads and writes when that id matches the lock.

## Using another college's email domain

The domain is set in three places: `COLLEGE_EMAIL_DOMAIN` in `js/config.js`, `public.college_domain()` in the SQL, and the `COLLEGE_EMAIL_DOMAIN` secret of the edge functions (default `bennett.edu.in`).

## Adding a subject's real notes

All course content lives in Supabase (Table Editor), not in the code:

| Table | One row per | Key columns |
|---|---|---|
| `subjects` | subject / region | `id`, `position`, `name`, `region`, `boss`, `badge`, `color`, `sample`, `published` |
| `modules` | module of a subject | `subject_id`, `idx` (0, 1, …), `name`, `hours` |
| `topics` | level | `id` (progress is saved against it, don't rename), `subject_id`, `position`, `mod`, `title`, `tag`, `intro` |
| `note_blocks` | piece of a level's notes (`topic_id`) or of a formula vault (`subject_id`) | `position`, `kind`, `data` |
| `flashcards` | card | `topic_id`, `position`, `front`, `back` |
| `questions` | quiz question | `topic_id`, `position`, `prompt`, `options` (2-6), `answer` (0-based), `why` |

Note block kinds (`data` shape): `heading` `{level: 3|4, text}`, `text` `{html}`, `formula` `{lines: [...]}`, `list` `{ordered, items: [...]}`, `table` `{head, rows: [[...]]}`, `note` `{html}` (shown as Nuto's tip), `example` `{text, code}`, `html` `{html}`. To replace a sample subject, set `sample` to false and add its topics, blocks, cards and questions. Trainees see changes on their next login. Flashcard and question progress is saved by position, so add new ones at the end of a level.

The browser never reads these tables directly: it calls `get_content()`, which sends the notes, cards and questions only for levels the trainee may open (the free levels, or every level of a subject they have a pass for). Locked levels arrive with their title and counts only. The free-level count is `free_levels_per_module()` in `0004_content.sql`; keep it equal to `FREE_LEVELS_PER_MODULE` in `js/config.js`.

Demo mode (no Supabase URL) reads `assets/demo-content.json` if it exists locally, otherwise the small public sample `assets/demo-sample.json` (two subjects, three free levels each).

## Course content (kept out of this repo)

The full notes, flashcards, quizzes and PYQs are paid content, so the files that hold them are **not committed** (they are in `.gitignore`):

- `supabase/seed.sql`: B.Tech CSE subjects
- `supabase/seed_courses.sql`: the other courses (B.Tech AI, BBA, …)
- `supabase/seed_pyqs.sql`: PYQ sections
- `assets/demo-content.json`: the full course for demo mode

Keep them in a private place the team controls (a private repository or a shared drive), copy them into these paths locally, and run the SQL files in the Supabase SQL Editor after the migrations. The live database already holds the content; the files are only needed to re-create or update it.

## Before going live

- Restrict CORS in `supabase/functions/_shared/cors.ts` to your domain.
- Turn on CAPTCHA for sign-ins in Supabase so bots can't use up your email quota. Optionally add a "before user created" Auth hook that rejects any email not ending in `@bennett.edu.in` (the app already ignores such accounts).
- Send a test code to a Bennett address early: some college mail systems quarantine new senders, so use a custom SMTP domain and ask the IT team to allow it if codes land in spam.
- Add a Razorpay webhook as a backup for payments whose browser closed before `verify-payment` ran.
- Renewals: passes have `expires_at` (6 months by default). Expired trainees currently see a "contact the team" message; a renew-and-pay flow is the next step.
