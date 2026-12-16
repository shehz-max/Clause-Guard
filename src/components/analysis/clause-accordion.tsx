import { Check, X, FileText, Scale, AlertTriangle, CheckCircle2, Copy, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { stripMarkdown } from "@/lib/text/markdown";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        handleCopy();
      }}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-[#f4f2ec] border border-[#e2ded2] rounded-lg text-xs font-medium text-[#3d4450] hover:text-[#171b22] transition-all"
      title="Copy plain English"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#1e7a44]" />
          <span className="text-[#1e7a44]">Copied!</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          Copy
        </>
      )}
    </button>
  );
}

function ClauseCard({ clause }: { clause: any }) {
  const [showPlain, setShowPlain] = useState(true);
  const [expanded, setExpanded] = useState(false);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-[#e2ded2] rounded-2xl hover:border-[#d8d3c6] hover:shadow-md transition-all overflow-hidden"
    >
      {/* Header */}
      <div className="p-5">
        <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-[#171b22]">{clause.clause_title}</h3>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
              clause.is_standard 
                ? 'bg-[#e7f2ea] text-[#1e7a44] border border-[#e7f2ea]' 
                : 'bg-[#f7ecd4] text-[#9a6206] border border-[#f7ecd4]'
            }`}>
              {clause.is_standard ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {clause.is_standard ? 'No issue flagged' : 'Needs closer review'}
            </span>
          </div>
          <button type="button" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${clause.clause_title || 'clause'}`} onClick={() => setExpanded(!expanded)} className="text-[#8a919d] p-2 -m-2">
          <motion.span className="block" animate={{ rotate: expanded ? 180 : 0 }}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </motion.span>
          </button>
        </div>
        
        {/* Quick Plain English Preview */}
        <div className="p-3 bg-[#f4f2ec] rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-[#5c6470] font-medium">Plain English</div>
            <CopyButton text={stripMarkdown(clause.plain_english || "")} />
          </div>
          <p className="text-sm text-[#3d4450] leading-relaxed">{stripMarkdown(clause.plain_english || "")}</p>
        </div>
        
        {/* Key Terms */}
        {clause.key_terms && clause.key_terms.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {clause.key_terms.map((term: string, idx: number) => (
              <span key={idx} className="text-xs px-2 py-1 bg-[#f4f2ec] text-[#3d4450] rounded-md border border-[#e2ded2]">
                {term}
              </span>
            ))}
          </div>
        )}
        </div>
      </div>
      
      {/* Expanded Details */}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="px-5 pb-5 border-t border-[#e2ded2] pt-4"
        >
          {/* Plain English Section */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#c8102e]" />
                <span className="text-xs font-semibold text-[#5c6470] uppercase tracking-wider">Plain English</span>
              </div>
              <CopyButton text={stripMarkdown(clause.plain_english || "")} />
            </div>
            <p className="text-sm text-[#3d4450] leading-relaxed bg-[#e7f2ea] p-3 rounded-lg border border-[#e7f2ea]">
              {stripMarkdown(clause.plain_english || "")}
            </p>
          </div>
          
          {/* Legal Summary */}
          {clause.legal_summary && (
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Scale className="w-4 h-4 text-blue-500" />
                <span className="text-xs font-semibold text-[#5c6470] uppercase tracking-wider">What the clause says</span>
              </div>
              <p className="text-sm text-[#3d4450] leading-relaxed bg-blue-50 p-3 rounded-lg border border-blue-100">
                {stripMarkdown(clause.legal_summary)}
              </p>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

function ComparisonCard({ comparison }: { comparison: any }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 bg-white border border-[#e2ded2] rounded-2xl hover:border-blue-200 hover:shadow-md transition-all"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
        <div className="flex-1">
          <div className="text-xs text-[#8a919d] mb-1 font-medium uppercase tracking-wider">Topic</div>
          <div className="font-semibold text-[#171b22]">{comparison.topic}</div>
        </div>
        <span className={`text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-2 w-fit ${
          comparison.alignment === 'aligned' ? 'bg-[#e7f2ea] text-[#1e7a44] border border-[#e7f2ea]' :
          comparison.alignment === 'missing' ? 'bg-[#fdf0f2] text-[#c8102e] border border-red-200' :
          'bg-[#f7ecd4] text-[#9a6206] border border-amber-200'
        }`}>
          {comparison.alignment === 'aligned' ? <CheckCircle2 className="w-3.5 h-3.5" /> : 
           comparison.alignment === 'missing' ? <AlertTriangle className="w-3.5 h-3.5" /> :
           <Scale className="w-3.5 h-3.5" />}
          {String(comparison.alignment || 'review').charAt(0).toUpperCase() + String(comparison.alignment || 'review').slice(1)}
        </span>
      </div>
      
      <div className="grid md:grid-cols-2 gap-4">
        <div className="p-4 bg-[#f4f2ec] rounded-xl border border-[#e2ded2]">
          <div className="text-xs text-[#8a919d] mb-2 font-medium uppercase tracking-wider">Your Contract</div>
          <p className="text-sm text-[#3d4450]">{comparison.contract_stance}</p>
        </div>
        <div className="p-4 bg-gradient-to-br from-[#e7f2ea] to-[#fdf0f2] rounded-xl border border-[#e7f2ea]">
          <div className="text-xs text-[#1e7a44] mb-2 font-medium uppercase tracking-wider">Internal checklist</div>
          <p className="text-sm text-[#3d4450]">{comparison.best_practice}</p>
          {comparison.source_title && (
            <p className="text-xs text-[#5c6470] mt-2">Checklist source: {comparison.source_title}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function ClauseAccordion({ 
  clauses, comparisons 
}: { 
  clauses: any[], 
  comparisons: any[] 
}) {
  const [showComparisons, setShowComparisons] = useState(true);
  const [showClauses, setShowClauses] = useState(true);

  return (
    <div className="space-y-10">
      {/* Checklist comparison Section */}
      {comparisons.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 flex items-center justify-center">
                <Scale className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#171b22]">Checklist comparison</h2>
                <p className="text-sm text-[#5c6470]">Contract wording compared with ClauseGuard’s internal checklist, not an industry benchmark</p>
              </div>
            </div>
            <button
              aria-expanded={showComparisons} onClick={() => setShowComparisons(!showComparisons)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-[#e2ded2] rounded-xl text-sm font-medium text-[#3d4450] hover:text-[#171b22] hover:border-[#d8d3c6] transition-all"
            >
              {showComparisons ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showComparisons ? 'Hide' : 'Show'} ({comparisons.length})
            </button>
          </div>
          
          {showComparisons && (
            <div className="grid gap-4">
              {comparisons.map((c, i) => (
                <ComparisonCard key={i} comparison={c} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Clause Breakdown Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#f4f2ec] to-white border border-[#e2ded2] flex items-center justify-center">
              <FileText className="w-5 h-5 text-[#c8102e]" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#171b22]">Clause Breakdown</h2>
              <p className="text-sm text-[#5c6470]">Plain-English breakdown of each reviewed clause</p>
            </div>
          </div>
          <button
            aria-expanded={showClauses} onClick={() => setShowClauses(!showClauses)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-[#e2ded2] rounded-xl text-sm font-medium text-[#3d4450] hover:text-[#171b22] hover:border-[#d8d3c6] transition-all"
          >
            {showClauses ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showClauses ? 'Hide' : 'Show'} ({clauses.length})
          </button>
        </div>

        {clauses.length === 0 ? (
          <div className="text-center py-16 bg-[#f4f2ec] border border-[#e2ded2] rounded-2xl">
            <FileText className="w-12 h-12 text-[#d8d3c6] mx-auto mb-4" />
            <p className="text-[#5c6470] font-medium">No clause analysis available</p>
          </div>
        ) : showClauses && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clauses.map((c, i) => (
              <ClauseCard key={i} clause={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}