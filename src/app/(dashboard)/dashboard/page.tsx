import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { FileText, ArrowRight } from "lucide-react";
import { DeleteContractButton } from "@/components/dashboard/delete-contract-button";
import { computeQualityScorecard } from "@/lib/quality/scorecard";
import { deriveContractStatus, type DerivedStatus } from "@/lib/contract-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your contracts | ClauseGuard" };

type Doc = {
  id: string;
  filename: string;
  status: string;
  created_at: string;
  page_count?: number | null;
  // Slim analyses.metadata subset (see query below); full metadata
  // carries every group result and must not ship to a list page.
  analyses?: Array<Record<string, any>> | Record<string, any> | null;
};

/** One derived status for pill, counts and filters alike, so a
 *  terminal-degraded contract can never read Processing here while
 *  the contract page says Partial (or vice versa). */
function derivedOf(d: Doc): DerivedStatus {
  const row = Array.isArray(d.analyses) ? d.analyses[0] : d.analyses;
  return deriveContractStatus({
    documentStatus: d.status,
    metadata: row
      ? {
          degraded: row.degraded,
          degraded_groups: row.degraded_groups,
          coverage_complete: row.coverage_complete,
          phase: row.phase,
        }
      : null,
  }).status;
}

function statusPill(status: DerivedStatus) {
  if (status === "ready")
    return { label: "Ready", cls: "bg-[#e7f2ea] text-[#1e7a44]", dot: "bg-[#1e7a44]" };
  if (status === "partial")
    return { label: "Partial", cls: "bg-[#f7ecd4] text-[#9a6206]", dot: "bg-[#9a6206]" };
  if (status === "needs_attention")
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
    const listQuery = (columns: string) => (supabase.from("documents") as any)
      .select(columns)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    // Slim metadata subset via JSON paths: enough to derive
    // partial vs ready vs still-processing without shipping
    // state.results for every contract. If the embedded select
    // ever errors, fall back to the plain list (derived status
    // then rests on documents.status alone) instead of an
    // empty dashboard.
    let { data, error } = await listQuery(
      "id, filename, status, created_at, page_count, " +
      "analyses(degraded:metadata->degraded, degraded_groups:metadata->degraded_groups, " +
      "coverage_complete:metadata->coverage_complete, phase:metadata->state->>phase)"
    );
    if (error) {
      ({ data, error } = await listQuery(
        "id, filename, status, created_at, page_count"
      ));
    }
    if (error) loadError = true;
    docs = (data as Doc[]) || [];
  }

  let scorecard = computeQualityScorecard([]);
  if (user && docs.length) {
    const { data: chatRows } = await (supabase.from("chat_messages") as any).select("role, content, citations, created_at").in("document_id", docs.map(d => d.id)).order("created_at", { ascending: true });
    scorecard = computeQualityScorecard(chatRows || []);
  }
  const derived = new Map(docs.map((d) => [d.id, derivedOf(d)]));
  const countOf = (s: DerivedStatus) =>
    docs.filter((d) => derived.get(d.id) === s).length;
  const ready = countOf("ready");
  const partial = countOf("partial");
  const processing = countOf("processing");
  const attention = countOf("needs_attention");

  const filtered = docs.filter((d) => {
    if (q && !d.filename.toLowerCase().includes(q.toLowerCase())) return false;
    if (status === "ready") return derived.get(d.id) === "ready";
    if (status === "partial") return derived.get(d.id) === "partial";
    if (status === "processing") return derived.get(d.id) === "processing";
    if (status === "attention") return derived.get(d.id) === "needs_attention";
    return true;
  });

  const filters = [
    { id: "all", label: "All contracts" },
    { id: "ready", label: "Ready" },
    { id: "partial", label: "Partial" },
    { id: "processing", label: "Processing" },
    { id: "attention", label: "Needs attention" },
  ];


  return (
    <div className="max-w-6xl mx-auto pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl leading-[1.1] text-[#171b22]">Your contracts</h1>
          <p className="text-sm text-[#5c6470] mt-1.5">
            {docs.length} {docs.length === 1 ? "contract" : "contracts"} · {ready} ready
            {partial ? ` · ${partial} partial` : ""}
            {processing ? ` · ${processing} processing` : ""}
            {attention ? ` · ${attention} needs attention` : ""}
            {scorecard.questions ? ` · ${scorecard.questions} questions asked${scorecard.citationCoverage !== null ? `, ${scorecard.citationCoverage}% cited` : ""}` : ""}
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

      <div className="cg-card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-12 px-6">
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
                    const pill = statusPill(derived.get(d.id) ?? "processing");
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

    </div>
  );
}
