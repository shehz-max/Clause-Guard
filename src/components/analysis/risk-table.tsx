import { AlertCircle, AlertTriangle, Info, ShieldAlert, Lightbulb, Copy, CheckCircle2, HelpCircle } from "lucide-react";
import { IdentifiedRisk } from "@/lib/analysis/risk-detector";
import { motion } from "framer-motion";
import { useState } from "react";

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const getConfidenceColor = (conf: number) => {
    if (conf >= 85) return { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'High confidence' };
    if (conf >= 70) return { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Good confidence' };
    if (conf >= 50) return { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Review recommended' };
    return { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Low confidence' };
  };
  
  const colors = getConfidenceColor(confidence);
  
  return (
    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg ${colors.bg}`} title={colors.label}>
      <span className={`text-xs font-semibold ${colors.text}`}>{confidence}%</span>
      <HelpCircle className={`w-3 h-3 ${colors.text}`} />
    </div>
  );
}

function RiskTypeBadge({ riskType }: { riskType?: string }) {
  if (!riskType) return null;
  
  return (
    <span className="text-xs font-medium px-2 py-1 bg-slate-100 text-slate-600 rounded-md">
      {risk_type_to_label(riskType)}
    </span>
  );
}

function risk_type_to_label(type: string): string {
  const labels: Record<string, string> = {
    'INDEMNIFICATION': 'Indemnity',
    'LIABILITY': 'Liability',
    'TERMINATION': 'Termination',
    'IP': 'IP',
    'CONFIDENTIALITY': 'Privacy',
    'PAYMENT': 'Payment',
    'RENEWAL': 'Renewal',
    'JURISDICTION': 'Jurisdiction',
    'WARRANTIES': 'Warranty',
    'GENERAL': 'General'
  };
  return labels[type] || type;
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
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-all"
      title="Copy recommendation"
    >
      {copied ? (
        <>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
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

export function RiskTable({ risks }: { risks: IdentifiedRisk[] }) {
  if (!risks || risks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 rounded-2xl">
        <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center mb-5">
          <Info className="w-8 h-8 text-emerald-600" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">No Significant Risks Found</h3>
        <p className="text-slate-500 max-w-sm">This contract aligns well with standard legal safety protocols.</p>
      </div>
    );
  }

  const sortedRisks = [...risks].sort((a, b) => {
    const sMap = { high: 3, medium: 2, low: 1 };
    return sMap[b.severity as keyof typeof sMap] - sMap[a.severity as keyof typeof sMap];
  });

  const highCount = sortedRisks.filter(r => r.severity === 'high').length;
  const mediumCount = sortedRisks.filter(r => r.severity === 'medium').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-50 to-rose-50 border border-red-200 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Risk Assessment</h2>
            <p className="text-sm text-slate-500">{risks.length} issue{risks.length > 1 ? 's' : ''} identified</p>
          </div>
        </div>
        
        {/* Quick Stats */}
        <div className="flex items-center gap-4">
          {highCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <span className="text-sm font-semibold text-red-600">{highCount} High</span>
            </div>
          )}
          {mediumCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-semibold text-amber-600">{mediumCount} Medium</span>
            </div>
          )}
        </div>
      </div>

      {/* Risk Cards */}
      <div className="space-y-4">
        {sortedRisks.map((risk, i) => (
          <motion.div 
            key={i} 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`group p-6 rounded-2xl border transition-all hover:shadow-lg ${
              risk.severity === 'high' 
                ? 'bg-gradient-to-br from-red-50/50 to-rose-50/50 border-red-200 hover:border-red-300' 
                : risk.severity === 'medium' 
                ? 'bg-gradient-to-br from-amber-50/50 to-orange-50/50 border-amber-200 hover:border-amber-300'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-start gap-5">
              {/* Severity Icon */}
              <div className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${
                risk.severity === 'high' ? 'bg-red-100 text-red-600' : 
                risk.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                'bg-emerald-100 text-emerald-600'
              }`}>
                {risk.severity === 'high' ? <AlertCircle className="w-6 h-6" /> : 
                 risk.severity === 'medium' ? <AlertTriangle className="w-6 h-6" /> :
                 <Info className="w-6 h-6" />}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                {/* Title Row with Badges */}
                <div className="flex items-center gap-3 mb-3 flex-wrap">
                  <h3 className="text-base font-semibold text-slate-900">{risk.title}</h3>
                  <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg uppercase ${
                    risk.severity === 'high' ? 'bg-red-100 text-red-600' :
                    risk.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                    'bg-emerald-100 text-emerald-600'
                  }`}>
                    {risk.severity} Risk
                  </span>
                  {risk.risk_type && (
                    <span className="text-xs font-medium px-2 py-1 bg-slate-100 text-slate-600 rounded-md">
                      {risk_type_to_label(risk.risk_type)}
                    </span>
                  )}
                  {risk.confidence !== undefined && (
                    <ConfidenceBadge confidence={risk.confidence} />
                  )}
                </div>
                
                <p className="text-sm text-slate-600 mb-4 leading-relaxed">{risk.description}</p>
                
                {/* Reasoning (if available) */}
                {risk.reasoning && (
                  <div className="mb-4 p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <p className="text-xs text-slate-500 italic">{risk.reasoning}</p>
                  </div>
                )}
                
                {/* Recommendation */}
                <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Recommendation</div>
                    </div>
                    <CopyButton text={risk.recommendation} />
                  </div>
                  <p className="text-sm text-slate-800 font-medium">{risk.recommendation}</p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      
      {/* Confidence Legend */}
      <div className="flex items-center gap-6 text-xs text-slate-500 pt-4 border-t border-slate-200">
        <span className="font-medium">AI Confidence:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>85-99% (High)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>70-84% (Good)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span>50-69% (Review)</span>
        </div>
      </div>
    </div>
  );
}