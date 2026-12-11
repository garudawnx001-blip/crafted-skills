# Crafted Skills backend: go-live checklist

Products are one-time purchases with lifetime access (no subscription). Every sale needs an approved affiliate's link.

## 1. Supabase project
1. Run the migrations in `supabase/migrations` (SQL editor or `supabase db push`).
2. Auth → Providers: Email on (email + password sign-up and sign-in).
3. Auth → URL configuration: Site URL `https://craftedskills.in`; redirect URLs `https://craftedskills.in/**` and `https://www.craftedskills.in/**`.
4. Auth → SMTP: set custom SMTP (for example Gmail with an app password, or a mail service). The built-in sender only sends a few emails an hour, so sign-up confirmations and password resets stop arriving without this.
5. Auth → Email: decide whether new learners must confirm their email before signing in. If confirmation is on, step 4 is required.

## 2. Edge functions (redeploy after every merge that changes them)
```
supabase functions deploy create-order
supabase functions deploy verify-payment
supabase functions deploy refund-order
supabase functions deploy video-otp
supabase functions deploy video-upload
supabase functions deploy video-import
supabase functions deploy razorpay-webhook --no-verify-jwt
supabase functions deploy notify --no-verify-jwt
```
`supabase/deploy/*.ts` holds single-file copies of six of these for pasting into the dashboard editor. Keep them in step with `supabase/functions`.

## 3. Secrets (typed in by the owner, never pasted in chat)
Supabase → Edge Functions → Secrets:
- `RAZORPAY_KEY_ID` (rzp_test_… for testing, rzp_live_… at launch)
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET` (long random text, the same one entered in Razorpay)
- `VDOCIPHER_API_SECRET`
- `GMAIL_APP_PASSWORD` (for the `notify` emails)
- `SITE_URL` (default `https://craftedskills.in`; links in emails use it)
- Optional: `MAIL_FROM`, `TEAM_EMAIL`

Without the Razorpay keys, checkout shows "Missing secret" and nobody can pay.

## 4. Razorpay
- Webhooks → Add: `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`, events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, with the secret from step 3.
- Test one purchase in test mode end to end (pay, access appears, commission row, refund).
- At launch: switch to live keys and set the approved website to `https://craftedskills.in`.

## 5. Website build (Vercel environment variables)
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ACCOUNTS=1`

## 6. Domain (Hostinger DNS): website records only, keep MX/email records
- `A @ 76.76.21.21`, `CNAME www cname.vercel-dns.com`
- Vercel: add `craftedskills.in` and `www.craftedskills.in`.
- `vercel.json` already redirects `/r/<code>` to the app's referral route, so affiliate links work as `https://craftedskills.in/r/<code>`.
