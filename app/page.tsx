import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Brand } from "@/components/Brand";
import { Empty } from "@/components/Empty";
import { configuredCloud } from "@/lib/ledger-cloud-config";
import { RETURNING_COOKIE, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import LedgerApp from "@/screens/Ledger";

export const metadata: Metadata = {
  title: "Finance Studio | Free Personal Finance Tracker",
  alternates: { canonical: "/" },
};

// Helps Google show the site name and understand what the app is.
const structuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": SITE_URL + "/#website",
      name: "Finance Studio",
      url: SITE_URL + "/",
    },
    {
      "@type": "WebApplication",
      name: "Finance Studio",
      url: SITE_URL + "/",
      description: SITE_DESCRIPTION,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
});

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const query = await searchParams;

  // Sign-in and password-reset links return with these parameters.
  const returning =
    (await cookies()).has(RETURNING_COOKIE) ||
    ["code", "error", "recover"].some(key => key in query);

  let cloud;
  try {
    cloud = configuredCloud({});
  } catch {
    return (
      <main className="auth-screen">
        <section className="panel auth-panel">
          <Brand />
          <Empty title="Finance Studio can’t connect" description="Try again in a moment." />
        </section>
      </main>
    );
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <LedgerApp cloud={cloud} welcomeFirst={!returning} />
    </>
  );
}
