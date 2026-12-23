# Finance Studio

Finance Studio tracks income, spending, cash movement, reimbursements and investments across 20 currencies. Monthly reporting uses Asia/Jakarta dates.

## Product tour

[![Watch the 80-second Finance Studio web and mobile product tour](https://finance-studio.whiteeorangee.com/product-tour/poster.jpg)](https://finance-studio.whiteeorangee.com/#product-tour)

[Watch the video](https://finance-studio.whiteeorangee.com/#product-tour) · [Open the MP4](https://finance-studio.whiteeorangee.com/product-tour/finance-studio.mp4)

## Run the demo

From this folder, run **npm ci** and **npm run dev**. Open the local address printed by the development server.

Leave the Supabase settings blank to use the demo. The sample entries are fictional. Changes in this mode stay in the current browser. Use Settings → Demo data to export demo data as JSON or reset it. To download an A4 statement, choose a reporting period and currency and select **Download PDF**. Overview exports the full financial report. Transactions exports a cash ledger with opening and closing balances. Reimbursements exports claims and payments, and Investments exports holdings, movements, and valuations. On Transactions, active filters limit the line items and entry details. Running balances and the summary still cover the full selected period and currency.

## Connect Supabase

1. Create a [Supabase project](https://supabase.com/dashboard/new).
2. In that project's **SQL Editor**, apply the migrations in order on a fresh database. Apply only pending migrations on an existing installation. [001 · Initial schema](supabase/migrations/001_initial.sql) · [002 · Account currencies](supabase/migrations/002_account_currencies.sql) · [003 · Finance sheets](supabase/migrations/003_finance_sheets.sql) · [004 · Historical entries and savings goals](supabase/migrations/004_history_and_savings_goals.sql) · [005 · Split reimbursements](supabase/migrations/005_split_reimbursements.sql) · [006 · Historical reimbursement payments](supabase/migrations/006_historical_reimbursement_payments.sql) · [007 · Combined reimbursement payments](supabase/migrations/007_combined_reimbursement_payments.sql) · [008 · Saved reimbursement people](supabase/migrations/008_reimbursement_people.sql) · [009 · Email verification and sheet deletion](supabase/migrations/009_email_verification_and_sheet_deletion.sql). For an existing live site, configure and test email delivery before rolling out migration 009. Deploy the matching application and apply 009 in the same rollout so older clients have minimal interruption.
   Apply [010 · Balance updates](supabase/migrations/010_balance_updates.sql) before deploying the balance update feature.
3. In **Authentication → URL Configuration**, set **Site URL** to your final site origin. Add the exact site root to the redirect allowlist. While email sign-in is active, also allow the recovery URL. This installation uses the following URLs.
   - **https://jason-finance-studio.convivialsorrel2.chatgpt.site/**
   - **https://jason-finance-studio.convivialsorrel2.chatgpt.site/?recover=1**
   
   To test locally, also allow **http://127.0.0.1:4173/** and **http://127.0.0.1:4173/?recover=1** and run the dev server on port 4173. Adjust the allowlist to match the actual local port. With email confirmation enabled, open the link in the same browser and browser profile that initiated signup. Use that same browser for password reset links, which open a screen to set the new password. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Password recovery documentation](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail)
4. Copy [.env.example](.env.example) to **.env.local** in this folder. Fill in **NEXT_PUBLIC_SUPABASE_URL** with the project URL and **NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY** with the publishable key. Both are browser configuration. The older public **anon** key also works. Keep the secret and service-role keys out of the app. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
5. Restart the development server to test the local configuration. For the hosted site, add **SUPABASE_URL** and **SUPABASE_PUBLISHABLE_KEY** in its environment settings, then publish a new deployment. The Worker reads these settings when Finance Studio opens and passes only the project URL and the browser-safe key to the browser. A production build uses **npm run build** and outputs its Worker bundle in **dist/server**.
6. Set up the sign-in providers below. Then open the site and sign in. In **Settings**, add a financial account with its currency, opening date and balance, then record an entry. Configure categories and custom fields there as needed.

Private Site access and Finance Studio sign-in are separate. Database policies restrict authenticated users to their own financial records. To verify the connection, use two Supabase accounts in separate browser profiles. Create accounts and entries in each, confirm the other account's records are absent, and sign out to verify that Finance Studio returns to sign-in. For API-level isolation checks, use user tokens to attempt cross-owner reads, changes and links.

## Keep Supabase awake

Supabase pauses Free projects after about a week of low database activity. [vercel.json](vercel.json) runs a Vercel cron job that calls **/api/keep-alive** once a day, between 20:00 and 21:00 UTC (03:00 to 04:00 in Jakarta). The route writes to the AI demo usage counter from migration 012 and uses one of the demo’s 100 daily requests. It never reads financial records. Cron jobs run only on the production deployment. Check **Settings → Cron Jobs** in Vercel for runs and errors. The mobile app shares this Supabase project, so it needs no separate job. [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)

## Google Search

The landing page is rendered on the server so search engines can read it without signing in. Each public page sets a canonical URL on **https://finance-studio.whiteeorangee.com** from [lib/site.ts](lib/site.ts). When you add a public page, give it a canonical URL and list it in [sitemap.xml](public/sitemap.xml). Keep the **google….html** verification files in **public**, because [Google Search Console](https://search.google.com/search-console) uses them to confirm ownership, one per Google account.

## Set up Google and Apple sign-in

1. In [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients), open the **Web application** client used by Supabase. Under **Authorized JavaScript origins**, add the Finance Studio origin, **https://finance-studio.whiteeorangee.com**, with no path. For local testing, add the exact local origin you use. Add your account as a test user if the app is in Testing. [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
2. Enable Google in the [Supabase authentication dashboard](https://supabase.com/dashboard/project/tobethdsotahhjgsnmnt/auth/providers) and use the same web client ID in the Google provider settings. Keep the client secret in Supabase and leave nonce checks enabled. Set **GOOGLE_CLIENT_ID** to the public web client ID in Vercel’s Production environment or the Worker environment, then deploy. Google opens a popup from Finance Studio and returns an ID token to the page. This flow uses the JavaScript origin and needs no Google redirect URI. [Supabase Google sign-in setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
3. In your Apple Developer account, enable **Sign in with Apple** on a primary App ID and associate a **Services ID** for the web app. Register **tobethdsotahhjgsnmnt.supabase.co** as a domain and add **https://tobethdsotahhjgsnmnt.supabase.co/auth/v1/callback** as a return URL. Create a Sign in with Apple key and use it to sign the Apple client secret. Enter the Services ID and signed secret in Supabase’s Apple provider settings, then enable Apple. Replace the signed secret before it expires, at most every six months. Keep the Apple key in your secret store. [Apple sign-in setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)
4. Set the hosting environment variable **FINANCE_AUTH_MODE=transition** to show Google, Apple and email sign-in together. Test the new sign-in methods in a separate browser profile. For an existing Finance Studio account, test with a provider that supplies the same verified email, and confirm the original sheets appear. Apple’s Hide My Email may send a relay address and open a separate account. [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking)
5. Once you have verified that the intended provider sign-ins work and you can reach your existing records, set **FINANCE_AUTH_MODE=oauth** to hide the password form. Keep the Email provider enabled for sign-in codes and leave the Phone provider disabled.

Finance Studio requests a one-time email code after a fresh password or social sign-in before loading financial records. An already verified browser session can refresh without asking for another code. The email code is a mailbox check and can also establish a Supabase session through its Email provider. Sign out after using a shared browser. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions)

To launch Google alongside email before Apple is ready, enable **Google** in the connected Supabase project, set **FINANCE_AUTH_MODE=google** in your hosting settings, and redeploy. Add your exact production URL to the Supabase redirect allowlist. If you use a Google test project, add your account as a test user. After signing in, check that your existing sheets appear before retiring any sign-in method.

## Brand Google sign-in

1. In **Google Auth Platform → Branding**, set the app name to **Finance Studio**, upload the [Finance Studio logo](public/email-logo.png), and provide the production homepage, public privacy-policy URL, and support email. Verify the authorized domain and submit and publish the branding. [Google brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)
2. After deployment, open Finance Studio in a separate browser profile, click **Sign in with Google**, and confirm that the popup returns to the app’s email-code screen. Complete the code check and confirm that your existing sheets appear. Google controls the exact account chooser and consent screen.

## Send branded verification emails

1. In Supabase **Authentication → Email → SMTP Settings**, configure a transactional SMTP provider and verified sender domain. Set **Sender name** to **Finance Studio** and use a sender on your domain, such as `accounts@your-domain.example`. Keep credentials in the dashboard. [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
2. In **Authentication → Email Templates → Magic link or OTP**, use **Your Finance Studio sign-in code** as the subject and paste the [sign-in code template](supabase/templates/sign-in-code.html). Keep `{{ .Token }}`. The template draws the logo with colored table cells so it renders when external images are blocked. Enable the Email provider, leave the Phone provider disabled, and test delivery to a mailbox you control. [Email OTP setup](https://supabase.com/docs/guides/auth/auth-email-passwordless)
3. For email registration, enable **Confirm email** and use the [confirmation template](supabase/templates/confirm-signup.html) under **Confirm signup**. The template includes the brand logo and the confirmation link. A custom auth domain also brands authentication links.
4. The template logo appears inside the email. A verified inbox avatar is controlled by the recipient's mail provider. For Gmail, configure BIMI for your sending domain if you want Finance Studio's logo beside the sender. [Gmail BIMI setup](https://support.google.com/a/answer/10911320)

## How totals work

- In **Settings**, use **Add sheet** to keep records for a business, personal budget or investments separate. Each sheet has its own accounts, categories and custom fields. Use **All sheets** in Overview to see them together. To permanently remove a custom sheet and its records, select it in Settings, choose **Delete sheet**, then type its name.
- Choose an account currency when creating the account. Entry forms follow the selected account’s currency. Choose **All currencies** in Overview to see totals side by side, or select a currency to see its details and export a PDF. Transfers, investment movements and reimbursements link accounts in the same sheet and currency.
- Account openings affect balances. Income and spending totals come from dated transactions.
- Entries before an account's tracking date appear in monthly reports and the activity calendar. The entry does not change that account's tracked balance. For a transfer or investment movement, the rule is applied to each account independently.
- Savings goals are allocations within a sheet and currency. **Available to spend** is today's tracked cash less the amounts set aside. A goal never changes your transaction history or bank balance. Update the set-aside amount as you save, and remove the goal to release that allocation.
- Transfers between cash accounts leave aggregate cash unchanged. Investment contributions and withdrawals move value between cash and investment accounts.
- Reimbursable expenses reduce cash by the amount paid. Personal spending is the share that belongs to you. Receipts add cash and reduce the open claim separately.
- Investment estimates use the last manually entered end-of-day valuation plus later contributions minus later withdrawals. Until you enter a valuation, the contributed balance supplies the estimate.
- PDFs are generated in the browser with [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans). DejaVu Sans supplies fallback glyphs for scripts such as Greek and Cyrillic. For characters outside both fonts’ glyph sets, the original text remains in Finance Studio.

## How the assistant answers

- Common questions about totals, balances, comparisons, recent entries, goals and claims are answered in the browser by [lib/quick-answers.ts](lib/quick-answers.ts) and [lib/quick-lookups.ts](lib/quick-lookups.ts), in English or Indonesian. So are simple entries and transfers, one per line, such as “coffee 45k from BCA”. It answers only when it understands every word. Anything else goes to the AI, and **Ask AI instead** is always available.
- AI replies stream as they are written. Requests start with Gemini 3.5 Flash-Lite, then try Gemini 3.1 Flash-Lite and **GEMINI_MODEL** when it is busy.
- Every draft still needs your review before it is saved.

## Spreadsheet entry

Choose **Add entry → Spreadsheet** or use **Spreadsheet** on Transactions. Paste from Excel or Sheets into the first matching cell. Core columns are Date, Type, Description, Amount, Account and Category. The destination, reimbursement, notes and custom field columns follow. Use **YYYY-MM-DD** or **DD/MM/YYYY**, account and category names from the selected sheet, and each account’s currency for its amount. For example, enter **125.000,50** in IDR and **125,000.50** in USD. Each used row requires Date, Type, Description, Amount, and Account. Blank rows are skipped. Transfers need a destination, and reimbursable expenses need a payer. Custom fields are optional in spreadsheet entry. The whole batch stays open for correction when any row is invalid.

The grid opens with one blank row. Use **Add row** for one more, or the arrow beside it to add a batch. Type into cells, paste from a spreadsheet, or use the controls inside cells to choose dates and listed options. Hover over a column heading for an explanation. To fill multiple columns down together, Shift-click a range or Ctrl-click (Command-click on Mac) individual cells in the same row, then drag the corner of a selected cell. Use **Ctrl+D** or **Command+D** to copy from the row above. The Destination picker is available for transfers and investment movements.

For expenses, the form offers **None**, **Partial**, and **Full** reimbursement. In the spreadsheet, use **Reimbursement (optional)** for the amount owed back and **Amount** for the entire expense. Leave **Due date** blank when there is no deadline.

## Signed-in AI assistant

The Assistant tab accepts custom English or Indonesian requests and PDF, image, CSV or text attachments. It reads the authenticated owner's saved records afresh on each request using the caller's JWT and Supabase row-level security; it never uses a service-role key. Apply migration [011 · AI assistant usage](supabase/migrations/011_ai_assistant_usage.sql) before enabling this endpoint. Email verification is required, with a persistent limit of 100 requests per user per UTC day and at least five seconds between requests.

The AI prepares transaction batches and validated setup, savings-goal, valuation, balance and reimbursement-payment changes for review. Confirm or submit a preview to save it through the existing Supabase save flow. Newly saved records persist after reload and are included in the next AI report. New accounts must be approved before proposing their transactions. Drafts and chat remain local to the current tab; the on-screen privacy notice explains Google's processing before sending.

Ask for a PDF, such as **Download my October 2026 transaction report as a PDF in IDR**, or specify Overview, Reimbursements or Investments. The AI returns a validated report specification; the browser calls the same statement renderer as the existing Download PDF button, starts the download and adds a save link to the reply. Reports contain saved records, follow the requested sheet/month/year/all-time scope, and generate separate files for different currencies. No invented download URL or separate PDF-generation service is used.

`/api/assistant` is authenticated. The isolated public demo uses `/api/ai-demo` and has no private-record access or setup/export tools.

## Fictional AI portfolio demo

`/ai-demo` is public and requires no sign-in. Gemini 3.5 Flash generates live responses for five fixed fictional scenarios: complete-history summaries, expense searches, sample PDF extraction, a split dinner expense, and a follow-up correction. It remains separate from the signed-in Assistant.

The public API accepts only a scenario ID and optional server-signed conversation state. It never accepts arbitrary prompts, uploads, ledger rows, sheet IDs, or manual preview edits. The server supplies the fictional workspace and the included sample PDF; it does not read private financial tables or user sessions. Native Gemini function calls use validated decoding. Reports calculate exact currency-separated totals; previews include field validation, duplicate checks and statement reconciliation. Edited/approved entries are added only to an in-memory browser review ledger, and AI reports continue to describe the original sample history.

To activate it:

1. Apply migration [012 · public AI demo counters](supabase/migrations/012_ai_demo_usage.sql). Earlier migration 011 can remain installed but is not used by this demo.
2. Set **GEMINI_API_KEY** as a server-only Production secret in Vercel. Optionally set **GEMINI_MODEL** (default `gemini-3.5-flash`). The model must support PDFs and validated function calling. Never use a `NEXT_PUBLIC_*` prefix for this secret.
3. Keep the existing public Supabase URL and publishable-key configuration. The demo’s only database operation is the anonymous `ledger_ai_demo_reserve` counter RPC. It does not use a service-role key or access any financial tables.
4. Deploy the `vercel` branch with `npx next build`. The API route allows 240 seconds. Worker hosting dispatches the same endpoint to the demo handler.
5. Open `/ai-demo`, run the sample PDF and dinner/correction scenarios, edit a draft and submit it to the tab’s review ledger.

For automatic quota failover, optionally set **GEMINI_FALLBACK_API_KEY** as another server-only Production secret and redeploy. Use an independently provisioned Google Cloud project with available quota and access to the configured **GEMINI_MODEL**. [Gemini quotas apply per project, not per API key](https://ai.google.dev/gemini-api/docs/rate-limits); a second key in the primary project does not provide extra quota. Provision quota through Google’s normal project and billing controls.

The primary key/model is tried first on each request. A Gemini quota response (HTTP 429) or provider capacity response (HTTP 503) switches to the fallback, at most once per request. Optionally set **GEMINI_FALLBACK_MODEL** to a compatible model with available quota; blank keeps the primary model. Model limits can differ even within one project. Without a fallback key, a different fallback model uses the primary key. If quota runs out during tool processing, the read/preview-only generation restarts from the original request without returning partial results or reusing another model’s thought signatures. Both attempts share the same deadline and one application-limit reservation. Configuration errors, safety blocks and the app’s own visitor/user/global limits do not trigger fallback. Keep **GEMINI_API_KEY** unchanged: it still signs public demo conversations and hashes visitors even while generation uses the fallback. Neither key is sent to the browser.

The free shared demo is limited persistently to 100 visitor requests per UTC day globally, 20 per visitor, and at least five seconds between a visitor’s requests. Counters use a keyed network-address hash rather than raw IP addresses and are cleared once older than seven days on the next accepted request. Provider quotas may be lower. An optional, explicitly labeled recorded Gemini PDF example supports preview editing and browser-only submission when live quota is unavailable. Recorded replies and local edits never re-enter live AI context. Conversations expire after one hour and at most eight turns; the server signs their context to prevent visitors from injecting arbitrary content. The model has read/report/preview tools only and no SQL, arbitrary network, or save tool. Chat, review edits and added rows are not saved to a server database. The privacy policy describes Google’s processing of fictional API content.


Use **Month**, **Year**, or **All time** to set the reporting period on Overview, Transactions, Reimbursements, and Investments. The PDF uses the same period. The activity calendar appears in Month view. Savings goals show cash and allocations as of today.
