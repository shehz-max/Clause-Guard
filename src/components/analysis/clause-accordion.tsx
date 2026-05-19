import { Check, X, FileText, Scale, AlertTriangle, CheckCircle2, Copy, Eye, EyeOff, HelpCircle } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const getConfidenceColor = (conf: number) => {
    if (conf >= 85) return { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'High confidence' };
    if (conf >= 70) return { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Good confidence' };
    return { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Review recommended' };
  };
  
  const colors = getConfidenceColor(confidence);
  
  return (
    <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${colors.bg}`} title={colors.label}>
      <span className={`text-xs font-semibold ${colors.text}`}>{confidence}%</span>
      <HelpCircle className={`w-3 h-3 ${colors.text}`} />
    </div>
  );
}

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
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-all"
      title="Copy plain English"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          <span className="text-emerald-600">Copied!</span>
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
      className="bg-white border border-slate-200 rounded-2xl hover:border-purple-200 hover:shadow-md transition-all overflow-hidden"
    >
      {/* Header */}
      <div 
        className="p-5 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-slate-900">{clause.clause_title}</h3>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
              clause.is_standard 
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                : 'bg-amber-50 text-amber-600 border border-amber-100'
            }`}>
              {clause.is_standard ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {clause.is_standard ? 'Standard' : 'Non-Standard'}
            </span>
            {clause.confidence !== undefined && (
              <ConfidenceBadge confidence={clause.confidence} />
            )}
          </div>
          <motion.div
            animate={{ rotate: expanded ? 180 : 0 }}
            className="text-slate-400"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </motion.div>
        </div>
        
        {/* Quick Plain English Preview */}
        <div className="p-3 bg-slate-50 rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-slate-500 font-medium">Plain English</div>
            <CopyButton text={clause.plain_english} />
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{clause.plain_english}</p>
        </div>
        
        {/* Key Terms */}
        {clause.key_terms && clause.key_terms.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {clause.key_terms.map((term: string, idx: number) => (
              <span key={idx} className="text-xs px-2 py-1 bg-purple-50 text-purple-600 rounded-md border border-purple-100">
                {term}
              </span>
            ))}
          </div>
        )}
      </div>
      
      {/* Expanded Details */}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="px-5 pb-5 border-t border-slate-100 pt-4"
        >
          {/* Plain English Section */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Plain English</span>
              </div>
              <CopyButton text={clause.plain_english} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-emerald-50 p-3 rounded-lg border border-emerald-100">
              {clause.plain_english}
            </p>
          </div>
          
          {/* Legal Summary */}
          {clause.legal_summary && (
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Scale className="w-4 h-4 text-blue-500" />
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Legal Impact</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed bg-blue-50 p-3 rounded-lg border border-blue-100">
                {clause.legal_summary}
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
      className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-blue-200 hover:shadow-md transition-all"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
        <div className="flex-1">
          <div className="text-xs text-slate-400 mb-1 font-medium uppercase tracking-wider">Topic</div>
          <div className="font-semibold text-slate-900">{comparison.topic}</div>
          {comparison.confidence !== undefined && (
            <div className="mt-1">
              <ConfidenceBadge confidence={comparison.confidence} />
            </div>
          )}
        </div>
        <span className={`text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-2 w-fit ${
          comparison.alignment === 'aligned' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
          comparison.alignment === 'missing' ? 'bg-red-50 text-red-600 border border-red-200' :
          'bg-amber-50 text-amber-600 border border-amber-200'
        }`}>
          {comparison.alignment === 'aligned' ? <CheckCircle2 className="w-3.5 h-3.5" /> : 
           comparison.alignment === 'missing' ? <AlertTriangle className="w-3.5 h-3.5" /> :
           <Scale className="w-3.5 h-3.5" />}
          {comparison.alignment.charAt(0).toUpperCase() + comparison.alignment.slice(1)}
        </span>
      </div>
      
      <div className="grid md:grid-cols-2 gap-4">
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wider">Your Contract</div>
          <p className="text-sm text-slate-700">{comparison.contract_stance}</p>
        </div>
        <div className="p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
          <div className="text-xs text-emerald-600 mb-2 font-medium uppercase tracking-wider">Best Practice</div>
          <p className="text-sm text-slate-700">{comparison.best_practice}</p>
          {comparison.industry_standard && (
            <p className="text-xs text-emerald-600 mt-2 italic">{comparison.industry_standard}</p>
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
      {/* Industry Benchmarking Section */}
      {comparisons.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 flex items-center justify-center">
                <Scale className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Industry Benchmarking</h2>
                <p className="text-sm text-slate-500">Contract vs. standard practices</p>
              </div>
            </div>
            <button
              onClick={() => setShowComparisons(!showComparisons)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-all"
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
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 flex items-center justify-center">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Clause Breakdown</h2>
              <p className="text-sm text-slate-500">Detailed analysis with confidence scores</p>
            </div>
          </div>
          <button
            onClick={() => setShowClauses(!showClauses)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-all"
          >
            {showClauses ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showClauses ? 'Hide' : 'Show'} ({clauses.length})
          </button>
        </div>

        {clauses.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 border border-slate-200 rounded-2xl">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500 font-medium">No clause analysis available</p>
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