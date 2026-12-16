"use client";

import { useChat } from "ai/react";
import { Send, Bot, User, Loader2, Sparkles, MessageSquare, Copy, MapPin, Hash, AlertCircle, RefreshCw, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { stripMarkdown } from "@/lib/text/markdown";

interface ChunkRef {
  id: string;
  content: string;
  clause_title?: string | null;
  page_number?: number | null;
}

interface CitationTarget {
  index: number;
  chunk_id: string;
  page_number?: number | null;
  clause_title?: string | null;
}

// Parse the citation map persisted with a saved message. Anything
// malformed is dropped: a citation with no verified target renders as
// plain text, never as a button to some other answer's clause.
function parsePersistedCitations(raw: unknown): CitationTarget[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c: any) => c && typeof c.chunk_id === "string" && Number.isFinite(c.citation_number))
    .map((c: any) => ({
      index: c.citation_number - 1,
      chunk_id: c.chunk_id,
      page_number: c.page_number ?? null,
      clause_title: c.clause_title ?? null,
    }))
    .sort((a, b) => a.index - b.index);
}

// Ask tab. Cite-or-refuse is enforced server-side; this UI renders the
// server's real citation map (X-Citation-Map header) and jumps to the
// exact chunk in the Document tab. No invented page numbers, no
// fabricated source text, no dead buttons.
export function ChatInterface({ documentId, documentName = "Contract", chunks = [] }: { documentId: string; documentName?: string; chunks?: ChunkRef[] }) {
  const pendingCitations = useRef<CitationTarget[]>([]);
  const [citationsByMessage, setCitationsByMessage] = useState<Record<string, CitationTarget[]>>({});
  const [latestCitations, setLatestCitations] = useState<CitationTarget[]>([]);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const historyLoaded = useRef(false);

  const { messages, input, handleInputChange, handleSubmit, isLoading, error, reload, append, setMessages } = useChat({
    api: "/api/chat",
    body: { documentId },
    onResponse: (response) => {
      const header = response.headers.get("X-Citation-Map");
      if (!header) { pendingCitations.current = []; return; }
      try {
        // Header is base64 of UTF-8 JSON; atob alone mojibakes
        // non-ASCII clause titles.
        const bytes = Uint8Array.from(atob(header), (c) => c.charCodeAt(0));
        const decoded = JSON.parse(new TextDecoder().decode(bytes));
        pendingCitations.current = Object.entries(decoded).map(([k, v]: [string, any]) => ({
          index: parseInt(k, 10) - 1,
          chunk_id: v.chunk_id,
          page_number: v.page_number,
          clause_title: v.clause_title,
        })).sort((a, b) => a.index - b.index);
      } catch {
        pendingCitations.current = [];
      }
    },
    onFinish: (message) => {
      const map = pendingCitations.current;
      pendingCitations.current = [];
      if (map.length > 0) {
        setCitationsByMessage((prev) => ({ ...prev, [message.id]: map }));
        setLatestCitations(map);
      }
    },
  });

  // Load saved history once so a refresh or tab switch keeps the thread.
  useEffect(() => {
    if (historyLoaded.current) return;
    historyLoaded.current = true;
    fetch(`/api/chat?documentId=${documentId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const saved = data?.messages || [];
        if (saved.length > 0) {
          const restored = saved.map((m: any, i: number) => ({
            id: typeof m.id === "string" ? m.id : `saved-${i}`,
            role: m.role,
            content: m.content,
            createdAt: m.created_at ? new Date(m.created_at) : undefined,
            citations: parsePersistedCitations(m.citations),
          }));
          setMessages(restored.map(({ citations: _c, ...m }: any) => m));
          const byMessage: Record<string, CitationTarget[]> = {};
          for (const m of restored) {
            if (m.citations.length > 0) byMessage[m.id] = m.citations;
          }
          setCitationsByMessage(byMessage);
          const lastCited = [...restored].reverse().find((m: any) => m.citations.length > 0);
          if (lastCited) setLatestCitations(lastCited.citations);
        }
      })
      .catch(() => {});
  }, [documentId, setMessages]);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  const chunkById = new Map(chunks.map((c) => [c.id, c]));

  const jumpToCitation = (messageId: string, citationIndex: number) => {
    // Only this message's own map. No latest-answer fallback: that
    // highlighted the wrong clause for older answers after a refresh.
    const map = citationsByMessage[messageId] || [];
    const target = map.find((c) => c.index === citationIndex);
    if (!target) return;
    setActiveCitation(citationIndex);
    window.dispatchEvent(new CustomEvent("citation-click", {
      detail: { citationIndex, chunkId: target?.chunk_id, citationMap: map },
    }));
  };

  const exportEvidencePack = async () => {
    const { buildEvidencePack } = await import("@/lib/evidence-pack");
    const citations = Object.fromEntries(Object.entries(citationsByMessage).map(([id, cites]) => [id, cites.map(c => ({ ...c, excerpt: chunkById.get(c.chunk_id)?.content || null }))]));
    const text = buildEvidencePack({ documentName, exportedAt: new Date(), messages, citationsByMessage: citations, messageIds: messages.map(m => m.id) });
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const lines = pdf.splitTextToSize(text, 500);
    let y = 48;
    for (const line of lines) { if (y > 790) { pdf.addPage(); y = 48; } pdf.text(line, 48, y); y += 15; }
    pdf.save(`${documentName.replace(/\.[^.]+$/, "")}-evidence-pack.pdf`); setFeedback("Evidence pack downloaded.");
  };

  const copyAnswer = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(stripMarkdown(content));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch { setFeedback("Copy failed. Select the answer text and copy it manually."); }
  };

  const contractText = chunks.map((c) => `${c.clause_title || ""} ${c.content}`).join(" ").toLowerCase();
  const suggestions = [
    [/terminat|expir/, "What does this contract say about termination or expiry?"],
    [/payment|invoice|fee/, "What does this contract say about payment?"],
    [/liabil|indemn/, "What does this contract say about liability or indemnity?"],
    [/confidential|non-disclosure/, "What confidentiality obligations does this contract state?"],
    [/governing law|jurisdiction/, "What governing law or jurisdiction does this contract state?"],
    [/renew/, "What does this contract say about renewal?"],
  ].filter(([pattern]) => (pattern as RegExp).test(contractText)).map(([, q]) => q as string).slice(0, 4);
  if (suggestions.length === 0) suggestions.push("Summarise the obligations stated in this contract.", "Which dates or notice periods are stated in this contract?");

  const renderInline = (text: string, keyPrefix: string) =>
    text.split(/(\*\*[^*]+\*\*)/g).map((seg, j) =>
      seg.startsWith("**") && seg.endsWith("**") && seg.length > 4
        ? <strong key={`${keyPrefix}-${j}`}>{stripMarkdown(seg.slice(2, -2))}</strong>
        : <span key={`${keyPrefix}-${j}`}>{stripMarkdown(seg)}</span>
    );

  const renderContent = (messageId: string, content: string) =>
    content.split(/(\[\d+\])/g).map((part, i) => {
      const match = part.match(/\[(\d+)\]/);
      if (!match) return <span key={i}>{renderInline(part, String(i))}</span>;
      const index = parseInt(match[1], 10) - 1;
      const map = citationsByMessage[messageId] || [];
      const target = map.find((c) => c.index === index);
      // No verified target for this message (e.g. history saved before
      // citation persistence): show the marker as plain text.
      if (!target) return <span key={i}>{part}</span>;
      const chunk = target ? chunkById.get(target.chunk_id) : undefined;
      const title = target?.clause_title || chunk?.clause_title;
      const page = target?.page_number ?? chunk?.page_number;
      return (
        <span key={i} className="relative inline-block group">
          <button
            onClick={() => jumpToCitation(messageId, index)}
            className={`mx-0.5 px-2 py-0.5 text-xs font-bold rounded-lg transition-all ${
              activeCitation === index ? "bg-[#1e7a44] text-white" : "bg-[#e7f2ea] text-[#1e7a44] hover:bg-[#d7eadd]"
            }`}
            aria-label={title ? `View source clause: ${title}` : "View source clause"} title={title ? `Source: ${title}` : "View source in document"}
          >
            {part}
          </button>
          {(title || page || chunk) && (
            <span className="pointer-events-none absolute z-50 left-0 top-full mt-2 w-72 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-white rounded-2xl shadow-2xl border border-[#e2ded2] p-4 text-left">
              <span className="block text-sm font-semibold text-[#171b22]">{title || "Source clause"}</span>
              {page ? <span className="block text-xs text-[#5c6470] mt-0.5">Page {page}</span> : null}
              {chunk && (
                <span className="block text-sm text-[#3d4450] leading-relaxed mt-2 line-clamp-4">
                  “{chunk.content.slice(0, 280)}”
                </span>
              )}
              <span className="block text-xs font-medium text-[#c8102e] mt-2">Click to view in document</span>
            </span>
          )}
        </span>
      );
    });

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-[#f4f2ec] via-white to-[#e7f2ea]/30 rounded-2xl overflow-hidden">
      <div className="bg-white/80 backdrop-blur-sm border-b border-[#e2ded2]/60 px-6 py-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#c8102e] to-[#b30e2a] flex items-center justify-center text-white shadow-lg shadow-[#c8102e]/30">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-[#171b22] text-lg">Ask this contract</h3>
            <p className="text-sm text-[#5c6470]">Answers are checked for citations before they are shown, or refused.</p>
          </div>
          {messages.length > 0 && <button onClick={exportEvidencePack} className="ml-auto inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0a0d12] text-white text-xs font-semibold"><Download className="w-3.5 h-3.5" /> Evidence pack</button>}
          {latestCitations.length > 0 && (
            <div className="ml-auto hidden sm:flex items-center gap-1 p-2 bg-[#f4f2ec] rounded-lg">
              <Hash className="w-3 h-3 text-[#8a919d]" />
              <span className="text-xs text-[#5c6470] mr-1">Sources:</span>
              {latestCitations.map((c) => (
                <button
                  key={c.index}
                  onClick={() => {
                    setActiveCitation(c.index);
                    window.dispatchEvent(new CustomEvent("citation-click", {
                      detail: { citationIndex: c.index, chunkId: c.chunk_id, citationMap: latestCitations },
                    }));
                  }}
                  className={`w-6 h-6 text-xs font-bold rounded transition-all ${activeCitation === c.index ? "bg-[#1e7a44] text-white" : "bg-white text-[#3d4450] border border-[#e2ded2]"}`}
                >
                  {c.index + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8 space-y-6 min-h-[320px]">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#e7f2ea] to-[#fdf0f2] flex items-center justify-center mb-6 shadow-lg">
              <MessageSquare className="w-10 h-10 text-[#1e7a44]" />
            </div>
            <h3 className="text-xl font-semibold text-[#171b22] mb-2">What would you like to know?</h3>
            <p className="text-[#5c6470] mb-8 text-center max-w-md">
              Ask about this contract. If the answer is not in the document, ClauseGuard will say so instead of guessing.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg w-full">
              {suggestions.map((q) => (
                <button
                  key={q}
                  onClick={() => append({ role: "user", content: q })}
                  className="px-5 py-4 bg-white rounded-xl border border-[#e2ded2] hover:border-[#e5b6bd] hover:shadow-lg transition-all text-left text-sm font-medium text-[#3d4450]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          const isRefusal = m.role === "assistant" && m.content.startsWith("NOT IN DOCUMENT");
          const cites = citationsByMessage[m.id] || [];
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div className="max-w-[85%]">
                <div className={`rounded-2xl px-5 py-4 shadow-sm ${
                  m.role === "user"
                    ? "bg-[#0a0d12] text-[#f4f2ec] rounded-tr-md"
                    : isRefusal
                      ? "bg-[#fdf0f2] border border-[#e5b6bd] rounded-tl-md"
                      : "bg-white border border-[#e2ded2] rounded-tl-md"
                }`}>
                  <div className={`flex items-center gap-2 mb-3 pb-2 border-b ${m.role === "user" ? "border-white/20" : "border-[#e2ded2]"}`}>
                    {m.role === "user" ? <User className="w-4 h-4 text-white/80" /> : <Sparkles className="w-4 h-4 text-[#1e7a44]" />}
                    <span className={`text-xs font-medium ${m.role === "user" ? "text-white/80" : "text-[#5c6470]"}`}>
                      {m.role === "user" ? "You" : isRefusal ? "ClauseGuard · not in document" : "ClauseGuard"}
                    </span>
                    {m.role === "assistant" && cites.length > 0 && (
                      <span className="ml-auto text-[10px] text-[#1e7a44] bg-[#e7f2ea] px-2 py-0.5 rounded flex items-center gap-1">
                        <Hash className="w-3 h-3" /> {cites.length} cited source{cites.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <div className="text-sm leading-relaxed whitespace-pre-wrap">
                    {m.role === "assistant" ? renderContent(m.id, m.content) : m.content}
                  </div>
                  {m.role === "assistant" && (
                    <div className="mt-3 pt-3 border-t border-[#e2ded2] flex items-center gap-3">
                      <button onClick={() => copyAnswer(m.id, m.content)} className="text-xs text-[#5c6470] hover:text-[#1e7a44] flex items-center gap-1 transition-colors">
                        <Copy className="w-3 h-3" /> {copiedId === m.id ? "Copied" : "Copy answer"}
                      </button>
                      {cites.length > 0 && (
                        <button onClick={() => jumpToCitation(m.id, cites[0].index)} className="text-xs text-[#5c6470] hover:text-[#1e7a44] flex items-center gap-1 transition-colors">
                          <MapPin className="w-3 h-3" /> View source in document
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}

        <AnimatePresence>
          {isLoading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex justify-start">
              <div className="bg-white border border-[#e2ded2] rounded-2xl rounded-tl-sm p-4 flex items-center gap-2 shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-[#c8102e]" />
                <span className="text-xs text-[#8a919d]">Searching the contract…</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="flex justify-start" role="alert">
            <div className="bg-[#fdf0f2] border border-[#e5b6bd] rounded-2xl p-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-[#c8102e] shrink-0" />
              <p className="text-sm text-[#3d4450]">That question could not be answered just now. Nothing was guessed.</p>
              <button onClick={() => reload()} className="cg-btn cg-btn-ghost sm shrink-0">
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white/80 backdrop-blur-sm border-t border-[#e2ded2]/60 p-6">
        {feedback && <p className="text-xs text-[#3d4450] text-center mb-3" role="status" aria-live="polite">{feedback}</p>}
        <form onSubmit={handleSubmit} className="relative">
          <input
            value={input}
            onChange={handleInputChange}
            placeholder="Ask about your contract..."
            aria-label="Ask about your contract"
            className="w-full bg-[#f4f2ec] border border-[#e2ded2] rounded-2xl px-6 py-4 pr-14 text-sm focus:outline-none focus:ring-2 focus:ring-[#c8102e]/30 focus:border-[#c8102e] transition-all placeholder:text-[#8a919d]"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Send question"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-[#c8102e] text-white rounded-xl flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-[#c8102e]/30 transition-all"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
        <p className="text-xs text-[#8a919d] text-center mt-3">
          Select a citation to jump to its source clause.
        </p>
      </div>
    </div>
  );
}
