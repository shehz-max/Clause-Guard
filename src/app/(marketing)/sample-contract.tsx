"use client";

import { useEffect, useRef, useState } from "react";

type Key = "term" | "liab" | "nonc";

const DATA: Record<
  Key,
  {
    chip: string;
    ref: string;
    q: string;
    clause: string | null;
    stamp: string;
    a: string;
    v: React.ReactNode;
    note: React.ReactNode;
    refuse: boolean;
  }
> = {
  term: {
    chip: "Termination notice",
    ref: "§7.2",
    q: "How much notice to terminate?",
    clause: "term",
    stamp: "CITED §7.2",
    a: "Sixty (60) days’ prior written notice.",
    v: (
      <>
        Fees up to the effective date remain payable. <b>Verify in §7.2 above</b> — the
        governing words are highlighted.
      </>
    ),
    note: (
      <>
        sixty days —
        <br />
        fees still due
      </>
    ),
    refuse: false,
  },
  liab: {
    chip: "Liability cap",
    ref: "§8.1",
    q: "What is our maximum liability?",
    clause: "liab",
    stamp: "CITED §8.1",
    a: "Capped at three months of fees.",
    v: (
      <>
        Confidentiality breaches sit outside the cap. <b>Verify in §8.1 above</b> — the
        governing words are highlighted.
      </>
    ),
    note: (
      <>
        cap = 3 months’
        <br />
        fees, not uncapped
      </>
    ),
    refuse: false,
  },
  nonc: {
    chip: "Non-compete period",
    ref: "not in document",
    q: "What is the non-compete period?",
    clause: null,
    stamp: "NOT IN DOCUMENT",
    a: "The document does not say.",
    v: (
      <>
        Sections 7 and 8 cover termination and liability only. <b>No answer is invented</b> —
        that refusal is the feature.
      </>
    ),
    note: (
      <>
        not in this
        <br />
        agreement
      </>
    ),
    refuse: true,
  },
};

const CLAUSES = [
  {
    id: "x1",
    no: "§7.1",
    title: "Term",
    body: <>This Agreement begins on the Effective Date and continues until terminated under this Section 7.</>,
  },
  {
    id: "term",
    no: "§7.2",
    title: "Termination for convenience",
    body: (
      <>
        Either party may terminate this Agreement for convenience upon{" "}
        <span className="hl">sixty (60) days’ prior written notice</span> to the other party.
        Fees accrued up to the effective date of termination remain payable.
      </>
    ),
  },
  {
    id: "x2",
    no: "§7.3",
    title: "Termination for cause",
    body: (
      <>
        Either party may terminate immediately upon written notice if the other party materially
        breaches this Agreement and fails to cure within thirty (30) days.
      </>
    ),
  },
  {
    id: "liab",
    no: "§8.1",
    title: "Limitation of liability",
    body: (
      <>
        Neither party’s aggregate liability shall exceed{" "}
        <span className="hl">the fees paid in the three (3) months</span> preceding the claim,
        except for breaches of confidentiality.
      </>
    ),
  },
];


function Chips({ active, onPick }: { active: Key; onPick: (k: Key) => void }) {
  return (
    <div className="chips" role="group" aria-label="Scripted sample questions">
      {(Object.keys(DATA) as Key[]).map((k) => (
        <button
          key={k}
          type="button"
          className={`chip${active === k ? " on" : ""}`}
          aria-pressed={active === k}
          onClick={() => onPick(k)}
        >
          {DATA[k].chip}
          <span className="ref">{DATA[k].ref}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Hero + interactive scripted sample (preset Q&As, not live RAG).
 * Initial state (cited §7.2 answer) is
 * fully rendered server-side; interaction replays typing/highlight and can
 * show the §8.1 citation or the non-compete refusal.
 */
export function HeroSample() {
  const [active, setActive] = useState<Key>("term");
  const [typed, setTyped] = useState(DATA.term.q);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const play = (key: Key) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setActive(key);
    const q = DATA[key].q;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setTyped(q);
      return;
    }
    setTyped("");
    [...q].forEach((_, i) => {
      timers.current.push(setTimeout(() => setTyped(q.slice(0, i + 1)), 26 * i));
    });
  };

  const d = DATA[active];

  return (
    <div className="hero-grid">
      <div>
        <h1>
          <span className="line"><span>Search the</span></span>
          <span className="line"><span>contract,</span></span>
          <span className="line"><span className="it">not your memory<span className="dot">.</span></span></span>
        </h1>
        <p className="sub">
          ClauseGuard is AI contract search for small legal teams and anyone who works with
          contracts: AI search for legal documents where you upload a PDF or DOCX, ask in plain
          language, and get the <b>governing clause with its citation</b>, or an honest refusal
          when the document does not say.
        </p>
        <div className="cta-row">
          <a className="btn btn-red" href="#demo">
            Request a demo <span className="arr" aria-hidden="true">→</span>
          </a>
          <a className="btn btn-ghost" href="#trust">See it refuse</a>
        </div>
        <p className="fine-line">
          Scripted sample: preset questions, not live AI. Per-client setup. Not legal advice.
        </p>
        <Chips active={active} onPick={play} />
      </div>

      <div className="stage">
        <section className="doc" id="sample" aria-label="Scripted sample contract with cited answer">
          <div className="doc-head">
            <span className="t">MASTER SERVICES AGREEMENT · EXCERPT</span>
            <span className="sample">SCRIPTED SAMPLE</span>
          </div>
          <div className="doc-body">
            <div className="margin-note" aria-hidden="true">{d.note}</div>
            {CLAUSES.map((c) => (
              <div
                key={c.id}
                className={`clause${d.clause === c.id ? " active" : " dim"}`}
                data-c={c.id}
              >
                <div className="no">{c.no}</div>
                <div>
                  <p className="ct">{c.title}</p>
                  <p>{c.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="searchbar">
          <div className="q">
            <div className="typed" aria-live="polite">
              {typed}
              <span className="caret" aria-hidden="true" />
            </div>
          </div>
          <button type="button" className="askbtn" onClick={() => play(active)}>
            Ask
          </button>
        </div>

        <div className={`answer${d.refuse ? " refuse" : ""}`} aria-live="polite">
          <div className="stamp">{d.stamp}</div>
          <div className="a">{d.a}</div>
          <div className="v">{d.v}</div>
        </div>
      </div>
    </div>
  );
}
