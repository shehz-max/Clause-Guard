import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { FileText, ArrowRight } from "lucide-react";
import { DeleteContractButton } from "@/components/dashboard/delete-contract-button";
import { computeQualityScorecard } from "@/lib/quality/scorecard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your contracts | ClauseGuard" };

type Doc = {
  id: string;
  filename: string;
  status: string;
  created_at: string;
  page_count?: number | null;
};

function statusPill(status: string) {
  if (status === "analyzed")
    return { label: "Ready", cls: "bg-[#e7f2ea] text-[#1e7a44]", dot: "bg-[#1e7a44]" };
  if (status === "failed" || status === "error")
    return { label: "Needs attention", cls: "bg-[#f7ecd4] text-[#9a6206]", dot: "bg-[#9a6206]" };
  return { label: "Processing", cls: "bg-[#f4f2ec] text-[#5c6470]", dot: "bg-[#8a919d]" };
}

function when(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; status?: string }>;
}) {
  const { q = "", status = "all" } = (await searchParams) ?? {};
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let docs: Doc[] = [];
  let loadError = false;
  if (user) {
    const { data, error } = await (supabase.from("documents") as any)
      .select("id, filename, status, created_at, page_count")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) loadError = true;
    docs = (data as Doc[]) || [];
  }

  let scorecard = computeQualityScorecard([]);
  if (user && docs.length) {
    const { data: chatRows } = await (supabase.from("chat_messages") as any).select("role, content, citations, created_at").in("document_id", docs.map(d => d.id)).order("created_at", { ascending: true });
    scorecard = computeQualityScorecard(chatRows || []);
  }
  const ready = docs.filter((d) => d.status === "analyzed").length;
  const processing = docs.filter((d) => !["analyzed", "failed", "error"].includes(d.status)).length;
  const attention = docs.filter((d) => ["failed", "error"].includes(d.status)).length;

  const filtered = docs.filter((d) => {
    if (q && !d.filename.toLowerCase().includes(q.toLowerCase())) return false;
    if (status === "ready") return d.status === "analyzed";
    if (status === "processing") return !["analyzed", "failed", "error"].includes(d.status);
    if (status === "attention") return ["failed", "error"].includes(d.status);
    return true;
  });

  const filters = [
    { id: "all", label: "All contracts" },
    { id: "ready", label: "Ready" },
    { id: "processing", label: "Processing" },
    { id: "attention", label: "Needs attention" },
  ];

  const stats = [
    { label: "Contracts in workspace", value: docs.length, sub: docs.length === 1 ? "1 contract in this workspace" : "In this workspace only" },
    { label: "Ready to search", value: ready, sub: processing ? `${processing} still processing` : ready ? "All contracts processed" : "No contract is ready yet" },
    { label: "Needs attention", value: attention, sub: attention ? "Open the contract to retry analysis" : "Nothing flagged" },
  ];

  return (
    <div className="max-w-6xl mx-auto pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl md:text-[42px] leading-[1.08] text-[#171b22]">Your contracts.</h1>
          <p className="text-[#5c6470] mt-2 max-w-xl">
            Ready to search. Every answer cites its clause, or refuses honestly.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/upload" className="cg-btn cg-btn-red">
            Upload contract <ArrowRight className="arr w-4 h-4" />
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="cg-card p-5 mb-6 border-[#e5b6bd]" role="alert">
          <p className="font-semibold text-[#a30d26]">Your contracts could not be loaded.</p>
          <p className="text-sm text-[#5c6470] mt-1">This is a loading problem, not an empty workspace. Please refresh in a moment.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {stats.map((s) => (
          <div key={s.label} className="cg-card p-5">
            <p className="text-sm text-[#5c6470]">{s.label}</p>
            <p className="cg-serif text-[38px] leading-[1.1] mt-2 text-[#171b22]">{s.value}</p>
            <p className="text-sm text-[#5c6470] mt-1">{s.sub}</p>
          </div>
        ))}
      </div>

      <section className="cg-card p-5 mb-6" aria-label="Workspace quality scorecard">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-xl text-[#171b22]">Quality scorecard</h2><p className="text-sm text-[#5c6470]">Measured workspace activity, not an accuracy claim. Golden-question test: not recorded yet.</p></div><span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#f7ecd4] text-[#9a6206] h-fit">Golden test pending</span></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 text-sm">
          <div><p className="text-[#5c6470]">Questions</p><p className="cg-serif text-3xl">{scorecard.questions}</p></div>
          <div><p className="text-[#5c6470]">Citation coverage</p><p className="cg-serif text-3xl">{scorecard.citationCoverage === null ? "—" : `${scorecard.citationCoverage}%`}</p></div>
          <div><p className="text-[#5c6470]">Refusal rate</p><p className="cg-serif text-3xl">{scorecard.refusalRate === null ? "—" : `${scorecard.refusalRate}%`}</p></div>
          <div><p className="text-[#5c6470]">Cited answers</p><p className="cg-serif text-3xl">{scorecard.citedAnswers}</p></div>
        </div>
      </section>
      <div className="flex flex-wrap gap-2 mb-4" aria-label="Filter contracts">
        {filters.map((f) => (
          <Link
            key={f.id}
            href={`/dashboard?${new URLSearchParams({ ...(f.id !== "all" ? { status: f.id } : {}), ...(q ? { q } : {}) }).toString()}`}
            aria-current={status === f.id ? "page" : undefined} className={`px-4 py-2 rounded-full text-sm font-medium border transition-all hover:-translate-y-px ${
              status === f.id
                ? "bg-[#0a0d12] text-[#f4f2ec] border-[#0a0d12]"
                : "bg-white text-[#171b22] border-[#d8d3c6] hover:border-[#b9b2a0]"
            }`}
          >
            {f.label}
          </Link>
        ))}
        {q && (
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm bg-[#fdf0f2] text-[#a30d26] border border-[#e5b6bd]">
            Search: “{q}”
            <Link href={status !== "all" ? `/dashboard?status=${status}` : "/dashboard"} aria-label="Clear search" className="font-bold">×</Link>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        <div className="cg-card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 px-6">
              <div className="w-14 h-14 bg-[#f4f2ec] rounded-full flex items-center justify-center mx-auto mb-5">
                <FileText className="w-6 h-6 text-[#8a919d]" />
              </div>
              <h2 className="text-2xl text-[#171b22] mb-2">
                {docs.length === 0 ? "No contracts yet" : "Nothing matches"}
              </h2>
              <p className="text-[#5c6470] mb-7 max-w-md mx-auto">
                {docs.length === 0
                  ? "Upload your first PDF or DOCX contract, then ask it questions and get the governing clause with its citation."
                  : "No contract matches this filter. Clear the search or pick another status."}
              </p>
              <Link href={docs.length === 0 ? "/upload" : "/dashboard"} className="cg-btn cg-btn-red">
                {docs.length === 0 ? "Upload contract" : "Show all contracts"}
                <ArrowRight className="arr w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[560px]">
                <thead>
                  <tr className="text-[#8a919d] border-b border-[#e2ded2]">
                    <th className="font-medium px-5 py-3.5">Contract</th>
                    <th className="font-medium px-3 py-3.5">Status</th>
                    <th className="font-medium px-3 py-3.5">Uploaded</th>
                    <th className="px-5 py-3.5" aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => {
                    const pill = statusPill(d.status);
                    return (
                      <tr key={d.id} className="border-b border-[#e2ded2] last:border-0 hover:bg-[#faf8f2] transition-colors">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#171b22] leading-snug">{d.filename}</p>
                          <p className="text-xs text-[#8a919d] mt-0.5">
                            {d.page_count ? `${d.page_count} ${d.page_count === 1 ? "page" : "pages"} · ` : ""}
                            {d.filename.split(".").pop()?.toUpperCase()}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${pill.cls}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
                            {pill.label}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-[#5c6470] whitespace-nowrap">{when(d.created_at)}</td>
                        <td className="px-5 py-4 text-right">
                          <span className="inline-flex items-center gap-4">
                            <DeleteContractButton id={d.id} filename={d.filename} />
                            <Link
                              href={`/contract/${d.id}`}
                              className="font-semibold text-[#c8102e] hover:text-[#a30d26] whitespace-nowrap"
                            >
                              Open →
                            </Link>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className="cg-card p-5">
          <h2 className="text-xl text-[#171b22]">Recent activity</h2>
          <p className="text-sm text-[#5c6470] mt-1 mb-4">Most recently uploaded contracts and their current status.</p>
          {docs.length === 0 ? (
            <p className="text-sm text-[#5c6470]">
              Nothing yet. Upload a contract and its processing status will show here.
            </p>
          ) : (
            <ul className="space-y-4">
              {docs.slice(0, 5).map((d) => {
                const pill = statusPill(d.status);
                return (
                  <li key={d.id} className="flex gap-3 text-sm">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${pill.dot}`} />
                    <span>
                      <span className="text-[#171b22]">
                        {d.status === "analyzed"
                          ? `${d.filename} finished processing and is ready to search.`
                          : ["failed", "error"].includes(d.status)
                            ? `${d.filename} could not be processed.`
                            : `${d.filename} is processing.`}
                      </span>
                      <span className="block text-xs text-[#8a919d] mt-0.5">{when(d.created_at)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/upload" className="cg-btn cg-btn-ghost sm mt-5">
            Upload a contract <ArrowRight className="arr w-4 h-4" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
