"use client";

import { useState } from "react";
import { Download, FileText, Loader2, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import type { AnalysisReport } from "@/lib/analysis/pdf-generator";
import { format } from "date-fns";

interface ExportButtonProps {
  document: any;
  analysis: any;
}

export function ExportButton({ document, analysis }: ExportButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const handleExport = async () => {
    if (!analysis) return;
    
    setIsGenerating(true);
    setIsComplete(false);
    
    try {
      // Prepare report data
      const reportData: AnalysisReport = {
        documentName: document.filename,
        filename: document.filename.replace(/\.[^/.]+$/, ''),
        analysisDate: format(new Date(), 'MMMM d, yyyy h:mm a'),
        summary: analysis.summary || 'No summary available',
        overallRiskScore: analysis.overall_risk_score || 0,
        riskLevel: analysis.risk_level || 'Unknown',
        overallConfidence: analysis.metadata?.overall_confidence || 85,
        benchmarkScore: analysis.metadata?.benchmark_score || 0,
        risks: (analysis.risks || []).map((risk: any) => ({
          title: risk.title,
          severity: risk.severity,
          description: risk.description,
          recommendation: risk.recommendation,
          confidence: risk.confidence || 75,
          negotiation: risk.negotiation ? {
            suggested_replacement: risk.negotiation.suggested_replacement,
            explanation: risk.negotiation.explanation,
            what_to_say: risk.negotiation.what_to_say,
          } : undefined,
        })),
        clauses: (analysis.clause_analyses || []).map((clause: any) => ({
          clause_title: clause.clause_title,
          plain_english: clause.plain_english,
          is_standard: clause.is_standard,
        })),
        keyDates: (analysis.key_dates || []).map((date: any) => ({
          label: date.label,
          date: date.type === 'absolute' ? format(new Date(date.date), 'MMM d, yyyy') : date.date,
          type: date.type,
          category: date.category,
          urgency: date.urgency,
        })),
        comparisons: (analysis.best_practice_comparisons || []).map((comp: any) => ({
          topic: comp.topic,
          contract_stance: comp.contract_stance,
          best_practice: comp.best_practice,
          alignment: comp.alignment,
        })),
      };
      
      // Lazy-load jsPDF only when the user actually exports.
      const { downloadPDFReport } = await import("@/lib/analysis/pdf-generator");
      downloadPDFReport(reportData);
      setIsComplete(true);
      
      // Reset after 3 seconds
      setTimeout(() => {
        setIsComplete(false);
      }, 3000);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <motion.button
      onClick={handleExport}
      disabled={isGenerating || !analysis}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={`
        inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all
        ${isComplete 
          ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' 
          : 'bg-white text-slate-700 border border-slate-200 hover:border-emerald-300 hover:text-emerald-600'
        }
        ${isGenerating ? 'opacity-70 cursor-wait' : ''}
        ${!analysis ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      {isGenerating ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Generating...</span>
        </>
      ) : isComplete ? (
        <>
          <CheckCircle2 className="w-4 h-4" />
          <span>Downloaded!</span>
        </>
      ) : (
        <>
          <Download className="w-4 h-4" />
          <span>Export PDF</span>
        </>
      )}
    </motion.button>
  );
}