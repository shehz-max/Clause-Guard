import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ContractTabs } from "./tabs"; 
import { ExportButton } from "@/components/analysis/export-button";
import { ChevronLeft, Calendar } from "lucide-react";
import { deriveContractStatus } from "@/lib/contract-status";
import Link from "next/link";

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return notFound();
  const { id } = await params;

  // Column-pruned + paginated: the old select('*, analyses(*),
  // chunks(*)') shipped raw_text and every 1536-float embedding to
  // the browser and silently truncated chunks at 1000 rows.
  const selectDocument = (columns: string) => (supabase
    .from('documents') as any)
    .select(columns)
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  let { data: documentData, error } = await selectDocument(
    'id, filename, file_type, file_size_bytes, page_count, status, error_message, created_at, user_id, ingestion_warnings'
  );
  if (error) {
    // Pre-migration-013 column set.
    ({ data: documentData, error } = await selectDocument(
      'id, filename, file_type, file_size_bytes, page_count, status, error_message, created_at, user_id'
    ));
  }

  const doc = (documentData as any);
  if (error || !doc) return notFound();
  const ingestionWarnings: string[] = Array.isArray(doc.ingestion_warnings)
    ? doc.ingestion_warnings
    : [];

  const { data: analysisRows } = await (supabase.from('analyses') as any)
    .select('*')
    .eq('document_id', id)
    .order('created_at', { ascending: false })
    .limit(1);
  const analysis = (analysisRows as any[])?.[0] || null;

  const chunks: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await (supabase.from('chunks') as any)
      .select('id, content, clause_title, page_number, chunk_index, char_start, char_end')
      .eq('document_id', id)
      .order('chunk_index')
      .order('id')
      .range(from, from + 999);
    chunks.push(...((data as any[]) || []));
    if (!data || data.length < 1000) break;
  }
  doc.chunks = chunks;

  // Single derived status (documents.status + analysis phase /
  // degraded / coverage): terminal-degraded is Partial analysis,
  // never green Ready and never Processing, even when the final
  // documents.status write was lost.
  const derived = deriveContractStatus({
    documentStatus: doc.status,
    errorMessage: doc.error_message,
    metadata: analysis?.metadata,
  });
  const ready = derived.status === "ready";
  const partial = derived.status === "partial";
  const failed = derived.status === "needs_attention";

  return (
    <div className="max-w-6xl mx-auto pb-12">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-sm font-medium text-[#5c6470] hover:text-[#c8102e] transition-colors mb-5"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to contracts
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="text-3xl md:text-4xl leading-[1.1] text-[#171b22] break-words" title={doc.filename}>
            {doc.filename}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-[#5c6470] mt-2">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {new Date(doc.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </span>
            {doc.page_count ? <span>{doc.page_count} {doc.page_count === 1 ? "page" : "pages"}</span> : null}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                partial
                  ? "bg-[#f7ecd4] text-[#9a6206]"
                  : ready
                  ? "bg-[#e7f2ea] text-[#1e7a44]"
                  : failed
                    ? "bg-[#f7ecd4] text-[#9a6206]"
                    : "bg-[#f4f2ec] text-[#5c6470]"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${partial ? "bg-[#9a6206]" : ready ? "bg-[#1e7a44]" : failed ? "bg-[#9a6206]" : "bg-[#8a919d] animate-pulse"}`} />
              {partial ? "Partial analysis" : ready ? "Ready to search" : failed ? "Needs attention" : doc.status === "indexing" ? "Indexing" : derived.label}
            </span>
          </div>
        </div>
        {analysis && (ready || partial) ? <ExportButton document={doc} analysis={analysis} /> : null}
      </div>

      {ingestionWarnings.length > 0 && (
        <div className="mb-6 px-4 py-3 bg-[#fdf6e3] text-[#7a5b00] text-sm rounded-xl border border-amber-200" role="alert">
          <p className="font-semibold mb-1">Reading this document had caveats:</p>
          <ul className="list-disc pl-5 space-y-1">
            {ingestionWarnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        </div>
      )}
      {failed && doc.error_message && (
        <div className="mb-6 px-4 py-3 bg-[#fdf0f2] text-[#c8102e] text-sm rounded-xl border border-red-100" role="alert">
          {doc.error_message}
        </div>
      )}

      <ContractTabs document={doc} analysis={analysis} />
    </div>
  );
}
