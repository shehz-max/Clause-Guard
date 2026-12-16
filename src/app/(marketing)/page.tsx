import type { Metadata } from "next";
import "./landing.css";
import { HeroSample } from "./sample-contract";
import { RevealObserver } from "./reveal";

// Homepage-only metadata and structured data. Keeping these on the page
// (not the marketing layout) stops the FAQ schema and homepage
// descriptions leaking onto /privacy and /terms.
export const metadata: Metadata = {
  title: { absolute: "ClauseGuard | AI Contract Search With Citations" },
  description:
    "AI contract search for small legal teams. Ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal.",
  alternates: { canonical: "/" },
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

const faqs = [
  [
    "Is this legal advice?",
    "No. ClauseGuard is a reading and search tool for people who work with contracts. It finds and cites clauses; judgement stays with you and your counsel.",
  ],
  [
    "What files can I upload?",
    "PDF and DOCX contracts. The sample contract on this page is a scripted sample, not live AI — try the preset questions above before uploading anything real.",
  ],
  [
    "What happens when the answer is not in the document?",
    "ClauseGuard refuses rather than filling the gap with a plausible invention. You get a plain not-in-this-document answer instead of a guess.",
  ],
  [
    "How do I verify an answer?",
    "Answers cite the governing clause, with its section reference where the document provides one. The cited words are highlighted in the document itself, so verification takes one look.",
  ],
  [
    "How does the demo and setup work?",
    "Request a demo and Shehzad Akhtar replies directly. ClauseGuard is set up per client on your own documents, not sold as a self-serve subscription, so scope and access are agreed before anything real is uploaded.",
  ],
  [
    "What about security and privacy?",
    "The sample on this page is a scripted sample using sample data. For a real setup, document handling, retention and access are agreed in writing during the demo conversation. Nothing real should be uploaded before that.",
  ],
  [
    "Which languages does it read?",
    "English contracts today. Clause structure, headings and citations are handled for English PDF and DOCX documents; other languages are a setup conversation, not a promise on this page.",
  ],
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "https://clause-guard-rho.vercel.app/#software",
      name: "ClauseGuard",
      description:
        "AI contract search with citations. Ask a PDF or DOCX contract in plain language and get the governing clause with its citation, or an honest refusal when the document does not say.",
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
      mainEntity: faqs.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
  ],
};

const demoHref =
  "mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20demo%20request&body=Hi%20Shehzad%2C%0A%0AI%27d%20like%20a%20ClauseGuard%20demo.%0A%0AName%3A%0AOrganisation%3A%0ADocument%20types%20I%20work%20with%3A%0A";

export default function MarketingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RevealObserver />
      <main id="main">
        <section className="hero screen" aria-label="ClauseGuard AI contract search">
          <HeroSample />
        </section>

        <div className="paper">
          <section className="screen section-light" id="how">
            <div className="wrap">
              <div className="section-head reveal">
                <h2>
                  How AI contract search <span className="it">works.</span>
                </h2>
                <p>Legal document Q&amp;A with citations, or a refusal.</p>
              </div>

              <div className="steps">
                <article className="step reveal">
                  <div className="n">01</div>
                  <h3>Upload</h3>
                  <p>PDF or DOCX, chunked by clause structure.</p>
                  <div className="visual mini-doc" aria-hidden="true">
                    <b>MSA.pdf</b>
                    <b>§7 Termination</b>
                    <b>§8 Liability</b>
                  </div>
                </article>

                <article className="step reveal">
                  <div className="n">02</div>
                  <h3>Ask</h3>
                  <p>Plain-language questions, matched by hybrid search.</p>
                  <div className="visual" aria-hidden="true">
                    <p className="mini-q">“How much notice to terminate?”</p>
                  </div>
                </article>

                <article className="step reveal">
                  <div className="n">03</div>
                  <h3>Verify</h3>
                  <p>The governing clause, cited and highlighted in place.</p>
                  <div className="visual" aria-hidden="true">
                    <p className="mini-cite">
                      “…upon <span className="hl">sixty (60) days’ prior written notice</span>…”
                    </p>
                    <span className="mini-stamp">CITED §7.2</span>
                  </div>
                </article>
              </div>
            </div>
          </section>

          <section className="screen section-dark" id="trust">
            <div className="wrap trust-grid">
              <div className="reveal">
                <h2>
                  A refusal beats <span className="it">a confident guess.</span>
                </h2>
                <p className="lead">
                  Contract clause search AI that answers from your document only, and stops when it is silent.
                </p>
                <div className="trust-rows">
                  <div>
                    <h3>Your document only</h3>
                    <p>Answers come from the contract you uploaded.</p>
                  </div>
                  <div>
                    <h3>Checked sections shown</h3>
                    <p>A refusal shows where ClauseGuard looked.</p>
                  </div>
                  <div>
                    <h3>Clear limits</h3>
                    <p>
                      English PDF and DOCX. Not legal advice.{" "}
                      <a href="/trust">Read the trust sheet</a>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="refuse-card reveal">
                <div className="stamp stamp-dark">NOT IN DOCUMENT</div>
                <p className="q">“What is the non-compete period?”</p>
                <p className="a">
                  This sample has no non-compete clause, so there is nothing to cite.
                </p>
                <p className="checked">
                  Checked: <b>§7 Termination</b> · <b>§8 Liability</b>
                </p>
              </div>
            </div>
          </section>

          <section className="screen section-light" id="faq">
            <div className="wrap faq-grid">
              <div className="faq-side reveal">
                <h2>
                  Contract search <span className="it">FAQ.</span>
                </h2>
                <p>AI search for legal documents: what it reads, where it stops, and how setup works.</p>
                <a className="btn btn-red" href="#demo">
                  Request a demo <span className="arr" aria-hidden="true">→</span>
                </a>
              </div>

              <div className="faq-list">
                {faqs.map(([question, answer]) => (
                  <details name="faq" key={question}>
                    <summary>
                      <h3>{question}</h3>
                    </summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </div>

        <section className="screen final" id="demo">
          <div className="final-inner reveal">
            <p className="final-slogan">
              Search the contract, <span className="it">not your memory.</span>
            </p>
            <h2>Request a ClauseGuard demo</h2>
            <p>Set up per client, on your own documents. See a cited answer, then see a refusal.</p>
            <div className="cta-row">
              <a className="btn btn-red" href={demoHref}>
                Request a demo <span className="arr" aria-hidden="true">→</span>
              </a>
              <a className="btn btn-ghost" href="#sample">
                Try the sample
              </a>
            </div>
            <p className="fine-line">
              Email{" "}
              <a href="mailto:shehzad.akhtar124@gmail.com">shehzad.akhtar124@gmail.com</a>{" "}
              if the button does not open your mail app.
            </p>
          </div>
        </section>
      </main>

      <footer>
        <div className="foot-grid">
          <div className="foot-brand">
            <a className="logoA" href="#top" aria-label="ClauseGuard home">
              <b aria-hidden="true">§</b>ClauseGuard.
            </a>
            <p>ClauseGuard is a retrieval-augmented generation (RAG) system for law firms and contract teams, built by Shehzad Akhtar.</p>
          </div>
          <nav aria-label="Product">
            <p className="foot-h">Product</p>
            <a href="#how">How it works</a>
            <a href="#trust">Cite or refuse</a>
            <a href="#faq">FAQ</a>
            <a href="#demo">Request a demo</a>
          </nav>
          <nav aria-label="Legal and contact">
            <p className="foot-h">Legal</p>
            <a href="/trust">Trust sheet</a>
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms of Service</a>
            <a href="mailto:shehzad.akhtar124@gmail.com">Contact</a>
            <a href="https://seocontent.ai" rel="noopener">SCAI / SEO Content AI</a>
            <a href="https://new-portfolio-hazel-eta.vercel.app/" rel="noopener">Portfolio</a>
            <a href="https://github.com/shehz-max/Clause-Guard" rel="noopener">GitHub</a>
            <a href="https://www.linkedin.com/in/shehzad-akhter-dev" rel="noopener">LinkedIn</a>
          </nav>
        </div>
        <div className="fine">
          <span>Scripted sample data. Not legal advice.</span>
          <span>Built by Shehzad Akhtar</span>
        </div>
      </footer>
    </>
  );
}
