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
        <p>Last updated: 16 December 2026.</p>
        <h2>Demo requests</h2>
        <p>Requesting a demo opens an email to Shehzad Akhtar. Whatever you include in that email, such as your name, organisation and the document types you work with, is used only to reply and arrange the demo conversation.</p>
        <h2>Sample data</h2>
        <p>The contract shown on the homepage is a scripted sample using sample data, not live AI. It is not a real client document, and using the sample does not upload anything.</p>
        <h2>Real documents</h2>
        <p>ClauseGuard is set up per client. Before any real document is uploaded, document handling, retention, access and deletion are agreed in writing during the setup conversation. Do not upload real contracts before that agreement.</p>
        <h2>Workspace data and processors</h2>
        <p>In an invite-only workspace, account data, document text, extracted clauses, embeddings and chat history are stored in Supabase. Vercel hosts the application. Google Gemini creates embeddings, and Groq generates analysis and answers from retrieved clauses. Documents are stamped to the uploading account, and row-level security is designed to prevent one account from reading another account’s documents.</p>
        <h2>Retention and deletion</h2>
        <p>Deleting a contract removes its document record and associated clauses, analysis and chat history through database cascade rules. Retention periods and account deletion are agreed per client; account deletion is currently requested by email so it is not triggered accidentally.</p>
        <h2>Analytics</h2>
        <p>Analytics is not run inside the signed-in workspace. If analytics is enabled on the marketing pages, this policy will be updated before collection starts.</p>
        <h2>Contact</h2>
        <p>Questions about this policy: <a href="mailto:shehzad.akhtar124@gmail.com">shehzad.akhtar124@gmail.com</a>. See also the <a href="/terms">Terms of Service</a> or <a href="/#demo">request a demo</a>.</p>
      </section>
    </main>
  );
}
