import type { Metadata } from "next";

const description =
  "How ClauseGuard handles documents, demo requests and analytics data, and what is agreed in writing before any real document is uploaded.";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy | ClauseGuard" },
  description,
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    siteName: "ClauseGuard",
    locale: "en_US",
    url: "https://clause-guard-rho.vercel.app/privacy",
    title: "Privacy Policy | ClauseGuard",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy | ClauseGuard",
    description,
  },
};

export default function Page() {
  return (
    <main id="main">
      <section className="blk" style={{ maxWidth: 820, margin: "0 auto", padding: "72px 24px" }}>
        <h1>Privacy Policy</h1>
        <p>Last updated: 15 December 2026.</p>
        <h2>Demo requests</h2>
        <p>Requesting a demo opens an email to Shehzad Akhtar. Whatever you include in that email, such as your name, organisation and the document types you work with, is used only to reply and arrange the demo conversation.</p>
        <h2>Sample data</h2>
        <p>The contract shown on the homepage is a scripted sample using sample data, not live AI. It is not a real client document, and using the sample does not upload anything.</p>
        <h2>Real documents</h2>
        <p>ClauseGuard is set up per client. Before any real document is uploaded, document handling, retention, access and deletion are agreed in writing during the setup conversation. Do not upload real contracts before that agreement.</p>
        <h2>Analytics</h2>
        <p>If analytics is enabled on the marketing pages, this page will say so before collection starts. Analytics is never run inside the signed-in workspace.</p>
        <h2>Contact</h2>
        <p>Questions about this policy: <a href="mailto:shehzad.akhtar124@gmail.com">shehzad.akhtar124@gmail.com</a>. See also the <a href="/terms">Terms of Service</a> or <a href="/#demo">request a demo</a>.</p>
      </section>
    </main>
  );
}
