import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ContractTabs } from "./tabs"; 
import { ExportButton } from "@/components/analysis/export-button";
import { ChevronLeft, Calendar } from "lucide-react";
import Link from "next/link";

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return notFound();
  const { id } = await params;

  // Column-pruned + paginated: the old select('*, analyses(*),
  // chunks(*)') shipped raw_text and every 1536-float embedding to
  // the browser and silently truncated chunks at 1000 rows.
  const { data: documentData, error } = await (supabase
    .from('documents') as any)
    .select('id, filename, file_type, file_size_bytes, page_count, status, error_message, created_at, user_id')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  const doc = (documentData as any);
  if (error || !doc) return notFound();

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

  const ready = doc.status === "analyzed";
  const failed = ["failed", "error"].includes(doc.status);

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
                ready
                  ? "bg-[#e7f2ea] text-[#1e7a44]"
                  : failed
                    ? "bg-[#f7ecd4] text-[#9a6206]"
                    : "bg-[#f4f2ec] text-[#5c6470]"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${ready ? "bg-[#1e7a44]" : failed ? "bg-[#9a6206]" : "bg-[#8a919d] animate-pulse"}`} />
              {ready ? "Ready to search" : failed ? "Needs attention" : "Processing"}
            </span>
          </div>
        </div>
        {analysis && ready ? <ExportButton document={doc} analysis={analysis} /> : null}
      </div>

      <ContractTabs document={doc} analysis={analysis} />
    </div>
  );
}
