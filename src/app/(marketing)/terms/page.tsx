import type { Metadata } from "next";

const description =
  "Terms for the ClauseGuard demo and per-client setup, including the not-legal-advice limitation.";

export const metadata: Metadata = {
  title: { absolute: "Terms of Service | ClauseGuard" },
  description,
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    siteName: "ClauseGuard",
    locale: "en_US",
    url: "https://clause-guard-rho.vercel.app/terms",
    title: "Terms of Service | ClauseGuard",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Service | ClauseGuard",
    description,
  },
};

export default function Page() {
  return (
    <main id="main">
      <section className="blk" style={{ maxWidth: 820, margin: "0 auto", padding: "72px 24px" }}>
        <h1>Terms of Service</h1>
        <p>Last updated: 15 December 2026.</p>
        <h2>What ClauseGuard is</h2>
        <p>ClauseGuard is a reading and search tool for contracts. It finds and cites clauses and refuses when the document does not say. It is set up per client; it is not sold as a self-serve subscription on this site.</p>
        <h2>Not legal advice</h2>
        <p>ClauseGuard is not a law firm and does not provide legal advice. Always have qualified counsel review contracts before signing. Judgement about what a clause means for you stays with you and your counsel.</p>
        <h2>Sample limitation</h2>
        <p>The homepage sample is scripted, using sample data to demonstrate citation and refusal behaviour; it is not live AI output. It is not a warranty about any particular document or outcome.</p>
        <h2>Setup agreement</h2>
        <p>Scope, document handling, access and fees for a real setup are agreed in writing before work starts. Nothing on this page creates a client relationship by itself.</p>
        <h2>Contact</h2>
        <p>Questions about these terms: <a href="mailto:shehzad.akhtar124@gmail.com">shehzad.akhtar124@gmail.com</a>. See also the <a href="/privacy">Privacy Policy</a> or <a href="/#demo">request a demo</a>.</p>
      </section>
    </main>
  );
}
