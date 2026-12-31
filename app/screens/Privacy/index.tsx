import Link from "next/link";
import { Brand } from "@/components/Brand";

export function PrivacyScreen() {
  return (
    <div className="welcome privacy-page">
      <header className="welcome-header">
        <Link href="/" aria-label="Finance Studio home">
          <Brand />
        </Link>
      </header>
      <main className="panel privacy-policy">
        <h1>Privacy Policy</h1>
        <p className="policy-date">
          Last updated <time dateTime="2026-12-23">December 23, 2026</time>
        </p>
        <p>
          Finance Studio is a personal finance tracker. This policy explains what happens to your
          account information and the financial records you choose to enter.
        </p>

        <section aria-labelledby="google-sign-in">
          <h2 id="google-sign-in">Google Sign-In</h2>
          <p>
            When you sign in with Google, Finance Studio receives your Google account identifier,
            email address and basic profile information, such as your name and profile photo when
            available. We use this information to sign you in, associate your records with your
            account and deliver account verification messages. Supabase processes and stores sign-in
            and profile information on our behalf.
          </p>
          <p>
            Finance Studio uses Google access for sign-in only. It does not read your Gmail, Drive
            or Calendar. We do not send your financial records to Google for sign-in, sell Google
            user data or use it for advertising. Our use and transfer of information received from
            Google APIs follows the{" "}
            <a href="https://developers.google.com/terms/api-services-user-data-policy">
              Google API Services User Data Policy
            </a>
            , including its Limited Use requirements.
          </p>
        </section>

        <section aria-labelledby="financial-records">
          <h2 id="financial-records">Financial records</h2>
          <p>
            Finance Studio stores the information you enter, such as account names and balances,
            transactions, reimbursement details, investments, goals and notes. The app uses this
            information to maintain your ledger and generate charts and reports. Finance Studio does
            not connect to banks or ask for bank login credentials.
          </p>
          <p>
            If you list assets in an investment account, Finance Studio’s server asks Yahoo Finance
            for their prices when you search for an asset, add one or choose Update prices. It sends
            only the search text, asset codes and currency, never your amounts, account names or
            identity.
          </p>
          <p>
            In the signed-in app, Supabase stores your records and enforces account-level access
            controls. In the demo, changes stay in your browser’s local storage.
          </p>
        </section>

        <section aria-labelledby="ai-assistant">
          <h2 id="ai-assistant">AI assistant and statement uploads</h2>
          <p>
            The signed-in Assistant answers common questions and prepares simple entries on your
            device, without sending them to an AI provider at that time. Earlier messages in the
            same chat are included if you later message the AI. For other messages, or when you
            choose Ask AI instead, the selected AI provider processes your message, any attachments
            you select, and relevant account details and financial records retrieved for your
            request. Finance Studio AI uses Google’s Gemini API. You can instead choose Google
            Gemini, OpenAI GPT, or Anthropic Claude with your own API key in AI settings.
            Owner-scoped access controls and email verification apply to these reads. The assistant
            can prepare changes for review, but records are saved only when you confirm or submit
            the proposed change.
          </p>
          <p>
            A personal API key is held only in this browser tab’s memory for the current signed-in
            session. Refreshing the page, signing out, removing the key, or switching back to
            Finance Studio AI clears it. Finance Studio sends the key over HTTPS to its server and
            uses it only to authenticate your requests with the selected provider. We do not save
            personal keys in the database, browser storage, or site-wide settings, and never use
            them for another user’s requests. Personal-key requests do not fall back to the shared
            connection or another provider. Your provider controls API access, charges, rate limits,
            and data handling. See the{" "}
            <a href="https://openai.com/policies/business-terms/">OpenAI business terms</a>,{" "}
            <a href="https://www.anthropic.com/legal/commercial-terms">
              Anthropic commercial terms
            </a>
            , or <a href="https://ai.google.dev/gemini-api/terms">Gemini API terms</a> for your
            chosen service.
          </p>
          <p>
            Chat and unsaved previews stay in the current browser tab. Approved records are saved in
            Supabase and are available to later reports and new sign-ins. Requested report PDFs use
            the existing statement generator in your browser and can be downloaded from the AI
            reply. Do not send sensitive documents unless you are comfortable with your selected
            provider processing their contents. For Gemini, this includes any applicable
            unpaid-service provisions for product improvement and human review. Changing providers
            sends the current conversation to the new provider on your next request. A separate
            authenticated request counter stores daily counts and request times without storing chat
            text or API keys.
          </p>
          <p>
            The public AI portfolio demo uses fixed fictional scenarios, an included sample PDF, and
            a server-supplied fictional ledger. Google’s Gemini API generates live scenario replies.
            An optional PDF example recorded during development is explicitly labeled as a recorded
            response. The demo does not accept custom messages or uploaded files, read your
            signed-in financial records, or send your local preview edits to Google.
          </p>
          <p>
            Demo conversations and review entries stay in browser-tab memory. The server returns a
            signed conversation state so subsequent demo steps can be verified; it is not a database
            record. Starting a new chat or closing the tab clears the local conversation. Reports
            refer to the original fixed sample ledger, while edited and submitted review rows stay
            only in the tab.
          </p>
          <p>
            Google processes the fictional API content under its{" "}
            <a href="https://ai.google.dev/gemini-api/terms">Gemini API terms</a>, including the
            unpaid-service provisions permitting product improvement and human review. No real bank
            statements or personal financial records are accepted by this demo. A separate request
            counter stores daily counts and a keyed hash derived from the visitor’s network address
            without the raw address or chat content. Rows older than seven days are cleared when the
            demo next accepts a request. Hosting providers may retain technical request logs under
            their own policies.
          </p>
          <p>
            AI responses and proposed entries can contain errors. Review the sample document,
            calculated report evidence, dates, amounts and account mapping before submitting a
            fictional preview. Demo submissions never write to your Finance Studio account.
          </p>
        </section>

        <section aria-labelledby="service-providers">
          <h2 id="service-providers">Hosting, email and browser storage</h2>
          <p>
            Vercel hosts the website and may process technical information such as IP addresses and
            request logs to run and protect the service. Our email delivery provider processes your
            email address and the contents of verification and other account messages it delivers.
            If you contact support, we use the information you send to respond.
          </p>
          <p>
            Your browser stores sign-in session information so you can stay signed in. Use Sign out
            to end your session or clear the site’s browser data to remove locally saved demo
            changes.
          </p>
        </section>

        <section aria-labelledby="data-choices">
          <h2 id="data-choices">Your data choices</h2>
          <p>
            You can review, correct and delete financial records using the app’s controls. You can
            also download reports. To ask about your data or request account deletion, contact
            Finance Studio at <a href="mailto:whiteeorangee@gmail.com">whiteeorangee@gmail.com</a>.
          </p>
        </section>
      </main>
      <footer className="welcome-footer">
        <span>Finance Studio @whiteeorangee</span>
        <a href="mailto:whiteeorangee@gmail.com">Contact support</a>
      </footer>
    </div>
  );
}
