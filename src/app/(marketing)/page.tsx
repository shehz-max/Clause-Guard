import type { Metadata } from "next";
import "./landing.css";
import { HeroSample } from "./sample-contract";
import { RevealObserver } from "./reveal";

// Homepage-only metadata and structured data. Keeping these on the page
// (not the marketing layout) stops the FAQ schema and homepage
// descriptions leaking onto /privacy and /terms.
export const metadata: Metadata = {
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
        ["What files can I upload?", "PDF and DOCX contracts. The sample contract on this page is a scripted sample, not live AI — try the preset questions above before uploading anything real."],
        ["What happens when the answer is not in the document?", "ClauseGuard refuses rather than filling the gap with a plausible invention. You get a plain not-in-this-document answer instead of a guess."],
        ["How do I verify an answer?", "Answers cite the governing clause, with its section reference where the document provides one. The cited words are highlighted in the document itself, so verification takes one look."],
        ["How does the demo and setup work?", "Request a demo and Shehzad Akhtar replies directly. ClauseGuard is set up per client on your own documents, not sold as a self-serve subscription, so scope and access are agreed before anything real is uploaded."],
        ["What about security and privacy?", "The sample on this page is a scripted sample using sample data. For a real setup, document handling, retention and access are agreed in writing during the demo conversation. Nothing real should be uploaded before that."],
        ["Which languages does it read?", "English contracts today. Clause structure, headings and citations are handled for English PDF and DOCX documents; other languages are a setup conversation, not a promise on this page."],
      ].map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
  ],
};

export default function MarketingPage() {
  return (
    <>
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
/>
<RevealObserver />
<main id="main">
<div className="hero">
  <HeroSample />
  <div className="ticker"><div className="track" aria-hidden="true"><span>TERMINATION §7.2</span><span>LIABILITY CAP §8.1</span><span>CONFIDENTIALITY §9</span><span>GOVERNING LAW §12.4</span><span>INDEMNITY §10.1</span><span>PAYMENT TERMS §5.3</span></div></div>
</div>

<div className="paper">
  <div className="wrap screen screen-how">
    <h2 className="sr-only">How ClauseGuard works</h2><div className="proof" id="how">
      <div className="reveal"><div className="n">01</div><h3>Upload</h3><p>PDF or DOCX contracts, read as documents and chunked by clause structure, not fixed length.</p></div>
      <div className="reveal"><div className="n">02</div><h3>Ask</h3><p>Plain-language questions. No keyword guessing, no scrolling forty pages for one clause.</p></div>
      <div className="reveal"><div className="n">03</div><h3>Cited</h3><p>Answers cite the governing clause, with its section reference where the document provides one, highlighted in place.</p></div>
      <div className="reveal"><div className="n">04</div><h3>Refuses</h3><p>When the document does not say, ClauseGuard says so — instead of inventing an answer.</p></div>
    </div>

    <section className="blk" id="product">
      <div className="how-head reveal">
        <h2>Retrieval first. <span className="it">Answer second.</span></h2>
        <p>Most AI answers first and cites later, if at all. ClauseGuard finds the governing
          passage first, then answers only from what it found. Three steps, nothing hidden.</p>
      </div>
      <div className="how-cols">
        <article className="how-col reveal">
          <div className="how-num">1</div>
          <h3>The document, read by structure</h3>
          <p>ClauseGuard cleans the extracted text and chunks by structure, keeping headings
            with their clauses as far as the document&rsquo;s structure allows.</p>
          <div className="visual"><div className="mini-doc"><b>MSA.pdf</b><b>§7 Termination</b><b>§8 Liability</b><b>§9 Confidentiality</b></div>
            <p className="visual-note">Chunked by clause structure, not fixed length.</p></div>
        </article>
        <article className="how-col reveal">
          <div className="how-num">2</div>
          <h3>Search that shows its work</h3>
          <p>Hybrid search finds the governing passage and ranks it. You see exactly which
            clause the answer came from.</p>
          <div className="visual"><div className="mini-q">“How much notice to terminate?”<span className="caret"></span></div>
            <p className="visual-note">Plain language. No keyword guessing.</p></div>
        </article>
        <article className="how-col reveal">
          <div className="how-num">3</div>
          <h3>Check it in one click</h3>
          <p>The citation opens the source in place. If no passage matches, you get a
            refusal, not a confident guess.</p>
          <div className="visual"><p className="mini-cite">“…upon <span className="hl">sixty (60) days’ prior written notice</span> to the other party…”</p>
            <span className="mini-stamp">CITED §7.2</span></div>
        </article>
      </div>
    </section>
  </div>

  <section className="blk trust-blk screen" id="trust">
    <div className="wrap trust-grid">
      <div>
        <h2 style={{ marginTop: 22 }}>A refusal beats <span className="it">a confident guess.</span></h2>
        <p className="p">Generic chatbots fill gaps. ClauseGuard is built to answer from your document only —
          and to stop, visibly, when the document is silent.</p>
        <div className="compare reveal">
          <div><div className="lab">A generic chatbot guesses:</div><div className="guess">“Typically, non-competes run 12 months.”</div></div>
          <div><div className="lab">ClauseGuard refuses:</div><div className="ours">“Not in this document. <b>Nothing to cite.</b>”</div></div>
        </div>
      </div>
      <div className="refuse-card reveal">
        <div className="stamp">NOT IN DOCUMENT</div>
        <div className="q">“What is the non-compete period?”</div>
        <p className="a">This agreement contains no non-compete clause. Sections 7 and 8 cover termination
          and liability only — so there is nothing to cite, and no answer is invented.</p>
        <div className="checked">In this sample, <b>§7 Termination</b>, <b>§8 Liability</b> and <b>§9 Confidentiality</b> contain no non-compete clause.</div>
      </div>
    </div>
  </section>

  <div className="wrap">
    <section className="blk screen screen-faq" id="faq"><div className="faq-grid">
      <div className="faq-side reveal"><h2>Before you<br /><span className="it">ask.</span></h2>
      <p>Straight answers about what ClauseGuard is, what it reads, and where it stops.</p>
      <div className="faq-card"><h3>Still deciding?</h3>
      <p>Try the scripted sample contract first. See a cited answer, then see a refusal.
        That tells you more than any feature list.</p>
      <a className="btn btn-red" href="#demo">Request a demo <span className="arr">→</span></a></div></div><div>
      <details><summary><h3>Is this legal advice?</h3></summary>
        <p>No. ClauseGuard is a reading and search tool for people who work with contracts. It finds and cites clauses; judgement stays with you and your counsel.</p></details>
      <details><summary><h3>What files can I upload?</h3></summary>
        <p>PDF and DOCX contracts. The sample contract on this page is a scripted sample, not live AI — try the preset questions above before uploading anything real.</p></details>
      <details><summary><h3>What happens when the answer is not in the document?</h3></summary>
        <p>ClauseGuard refuses rather than filling the gap with a plausible invention. You get a plain not-in-this-document answer instead of a guess.</p></details>
      <details><summary><h3>How do I verify an answer?</h3></summary>
        <p>Answers cite the governing clause, with its section reference where the document provides one. The cited words are highlighted in the document itself, so verification takes one look.</p></details>
      <details><summary><h3>How does the demo and setup work?</h3></summary>
        <p>Request a demo and Shehzad Akhtar replies directly. ClauseGuard is set up per client on your own documents, not sold as a self-serve subscription, so scope and access are agreed before anything real is uploaded.</p></details>
      <details><summary><h3>What about security and privacy?</h3></summary>
        <p>The sample on this page is a scripted sample using sample data. For a real setup, document handling, retention and access are agreed in writing during the demo conversation. Nothing real should be uploaded before that.</p></details>
      <details><summary><h3>Which languages does it read?</h3></summary>
        <p>English contracts today. Clause structure, headings and citations are handled for
        English PDF and DOCX documents; other languages are a setup conversation, not a promise
        on this page.</p></details>
      </div></div></section>
  </div>


  <div className="wrap">
    <section className="blk screen screen-proof" id="proof">
      <div className="proofby">
        <div className="reveal">
          <h2>Built and run by <span className="it">one accountable person.</span></h2>
          <p>ClauseGuard is a retrieval-augmented generation (RAG) system for law firms and
            contract teams, built by Shehzad Akhtar — the developer and project manager behind
            <a href="https://seocontent.ai" rel="noopener">SCAI / SEO Content AI</a>, a live SaaS with real users.</p>
          <p>ClauseGuard is offered as proof plus per-client setup, not as a self-serve
            subscription: your documents, your setup, answers that cite their clause.</p>
          <p>More work: <a href="https://new-portfolio-hazel-eta.vercel.app/" rel="noopener">portfolio</a>,
            <a href="https://github.com/shehz-max/Clause-Guard" rel="noopener">GitHub</a> and
            <a href="https://www.linkedin.com/in/shehzad-akhter-dev" rel="noopener">LinkedIn</a>.</p>
        </div>
        <div className="stack reveal" aria-label="Technology stack">
          <div><b>Next.js</b><span>product and interface</span></div>
          <div><b>Supabase pgvector</b><span>clause retrieval store</span></div>
          <div><b>Gemini embeddings</b><span>document understanding</span></div>
          <div><b>Groq LLM</b><span>answers from retrieved clauses</span></div>
          <div><b>Hybrid search</b><span>keyword plus meaning, reranked</span></div>
        </div>
      </div>

    </section>
  </div>
  <div className="wrap">
    <section className="blk screen screen-notfor">
      <div className="notfor">
        <h2 className="reveal">Honest about <span className="it">what it is not.</span></h2>
        <div className="notfor-grid">
          <div className="reveal"><h3>ClauseGuard is for</h3><ul>
            <li>Contract clause search AI: find the governing clause fast, with a citation you can check.</li>
            <li>Legal document Q&amp;A with citations you can verify in the document itself.</li>
            <li>Teams who would rather hear “not in this document” than a confident invention.</li>
          </ul></div>
          <div className="reveal"><h3>ClauseGuard is not for</h3><ul>
            <li>Legal advice. Judgement stays with you and your counsel, always.</li>
            <li>Scanned image-only PDFs. It reads real PDF and DOCX text, chunked by clause structure.</li>
            <li>Generic chatbot questions. If the clause is not there, there is no answer to give.</li>
          </ul></div>
        </div>
      </div>
    </section>
  </div>
  <section className="final screen" id="demo">
    <h2 className="reveal" style={{ marginTop: 26 }}>Search the contract,<br /><span className="it">not your memory.</span></h2>
    <p className="reveal">ClauseGuard is set up per client, on your own documents. Request a demo, try the scripted sample contract, see a cited answer — then see a refusal.</p>
    <div className="cta-row reveal"><a className="btn btn-red" href="mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20demo%20request">Request a demo <span className="arr">→</span></a>
    <a className="btn btn-ghost" href="#sample">Try the scripted sample</a></div>
    <p className="fine-line reveal" style={{ textAlign: "center", maxWidth: 560, marginLeft: "auto", marginRight: "auto" }}>Demo requests go to Shehzad Akhtar directly. If the button does not open your mail app, email <a href="mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20demo%20request" style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>shehzad.akhtar124@gmail.com</a>. Per-client setup. Not legal advice.</p>
  </section>
</div>

</main>
<footer><div className="foot-grid">
  <div className="foot-brand"><a className="logoA" href="#top" aria-label="ClauseGuard home"><b>§</b>ClauseGuard.</a>
  <p>Ask a contract in plain language. Get the governing clause with its citation — or an honest refusal.</p></div>
  <div><p className="foot-h">Product</p><a href="#how">How it works</a><a href="#trust">Trust</a><a href="#faq">FAQ</a><a href="#demo">Request a demo</a></div>
  <div><p className="foot-h">Read</p><a href="#sample">Scripted sample contract</a><a href="#product">Citation, explained</a><a href="#trust">Why it refuses</a><a href="#proof">Who built it</a></div>
  <div><p className="foot-h">Account</p><a href="mailto:shehzad.akhtar124@gmail.com?subject=ClauseGuard%20demo%20request&amp;body=Hi%20Shehzad%2C%0A%0AI%27d%20like%20a%20ClauseGuard%20demo.%0A%0AName%3A%0AOrganisation%3A%0ADocument%20types%20I%20work%20with%3A%0A">Request a demo</a><a href="https://github.com/shehz-max/Clause-Guard" rel="noopener">GitHub</a><a href="https://www.linkedin.com/in/shehzad-akhter-dev" rel="noopener">LinkedIn</a><a href="mailto:shehzad.akhtar124@gmail.com">Contact</a></div>
  </div><p className="disclaimer">ClauseGuard is not a law firm and does not provide legal advice. Always have qualified counsel review contracts before signing.</p><div className="fine"><span>Scripted sample data on this page, not live AI. Not legal advice.</span><span>Built by Shehzad Akhtar · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a></span></div></footer>


    </>
  );
}
