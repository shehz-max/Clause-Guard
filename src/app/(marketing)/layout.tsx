import type { Metadata } from "next";
import "./landing.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "ClauseGuard",
    locale: "en_US",
    url: "https://clause-guard-rho.vercel.app/",
    title: "ClauseGuard | AI Contract Search With Citations",
    description:
      "AI contract search for small legal teams. Ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ClauseGuard | AI Contract Search With Citations",
    description:
      "AI contract search for small legal teams. Ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal.",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "https://clause-guard-rho.vercel.app/#software",
      name: "ClauseGuard",
      description:
        "AI contract search with citations. AI search for legal documents: ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal when the document does not say.",
      url: "https://clause-guard-rho.vercel.app/",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      author: { "@id": "https://clause-guard-rho.vercel.app/#shehzad-akhtar" },
    },
    {
      "@type": "WebSite",
      "@id": "https://clause-guard-rho.vercel.app/#website",
      name: "ClauseGuard",
      url: "https://clause-guard-rho.vercel.app/",
      inLanguage: "en",
      publisher: { "@id": "https://clause-guard-rho.vercel.app/#shehzad-akhtar" },
    },
    {
      "@type": "Person",
      "@id": "https://clause-guard-rho.vercel.app/#shehzad-akhtar",
      name: "Shehzad Akhtar",
      url: "https://new-portfolio-hazel-eta.vercel.app/",
      sameAs: [
        "https://github.com/shehz-max",
        "https://www.linkedin.com/in/shehzad-akhter-dev",
      ],
    },
    {
      "@type": "FAQPage",
      "@id": "https://clause-guard-rho.vercel.app/#faq",
      mainEntity: [
        ["Is this legal advice?", "No. ClauseGuard is a reading and search tool for people who work with contracts. It finds and cites clauses; judgement stays with you and your counsel."],
        ["What files can I upload?", "PDF and DOCX contracts. The sample contract on this page is labelled sample data — try the questions above before uploading anything real."],
        ["What happens when the answer is not in the document?", "ClauseGuard refuses and shows which sections were checked, rather than filling the gap with a plausible invention."],
        ["How do I verify an answer?", "Every answer carries its section reference. The governing words are highlighted in the document itself, so verification takes one look."],
        ["How does the demo and setup work?", "Request a demo and Shehzad Akhtar replies directly. ClauseGuard is set up per client on your own documents, not sold as a self-serve subscription, so scope and access are agreed before anything real is uploaded."],
        ["What about security and privacy?", "The sample on this page is labelled sample data. For a real setup, document handling, retention and access are agreed in writing during the demo conversation. Nothing real should be uploaded before that."],
        ["Which languages does it read?", "English contracts today. Clause structure, headings and citations are handled for English PDF and DOCX documents; other languages are a setup conversation, not a promise on this page."],
      ].map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
  ],
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="cg" id="top">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <a className="logoA" href="/" aria-label="ClauseGuard home"><b aria-hidden="true">§</b>ClauseGuard.</a>
        <nav aria-label="Primary">
          <a href="/#how">How it works</a>
          <a href="/#product">Product</a>
          <a href="/#trust">Trust</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <div className="head-right">
          <a className="signin" href="/auth/login">Sign in</a>
          <a className="btnSplit" href="/#demo"><span>Request a demo</span><b aria-hidden="true">→</b></a>
        </div>
      </header>
      {children}
    </div>
  );
}
