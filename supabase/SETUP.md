# Crafted Skills backend: go-live checklist

## 1. Supabase (client's Pro account)
1. Client creates the project (region: Mumbai `ap-south-1`) and invites the developer.
2. Run `migrations/20261209000000_init.sql` (SQL editor or `supabase db push`).
3. Auth → Providers: Email (OTP / magic link) on; Google on (OAuth client from Google Cloud, account hello.craftedskills@gmail.com).
4. Auth → URL configuration: Site URL `https://craftedskills.in`, redirect `https://craftedskills.in/**`.
5. Deploy functions: `create-order`, `verify-payment`, `razorpay-webhook` (no JWT check: `--no-verify-jwt`), `video-otp`.

## 2. Secrets (typed in by the owner, never pasted in chat)
Supabase → Edge Functions → Secrets:
- `RAZORPAY_KEY_ID` (rzp_test_… for testing, rzp_live_… at launch)
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET` (any long random text, the same one entered in Razorpay)
- `VDOCIPHER_API_SECRET`

## 3. Razorpay
- Webhooks → Add: `https://<project>.supabase.co/functions/v1/razorpay-webhook`, events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`.
- At launch: regenerate the live key (breaks the old site's checkout, so do it at domain switch), update approved website to `https://craftedskills.in`.

## 4. Website build (Vercel env vars)
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ACCOUNTS=1`

## 5. Domain (Hostinger DNS) — website records only, keep MX/email records
- `A @ 76.76.21.21`, `CNAME www cname.vercel-dns.com`
- Vercel: add `craftedskills.in` and `www.craftedskills.in`; rewrite `/r/:slug` → `/r.html` for name links.
