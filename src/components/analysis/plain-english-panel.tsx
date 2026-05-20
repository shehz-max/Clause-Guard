"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Users, AlertTriangle, CheckCircle, Copy, RefreshCw, ChevronDown, ChevronRight, HelpCircle, Lightbulb, Scale, FileText, MessageSquare, Share2, Download, Eye, EyeOff, AlignLeft, Columns, File } from "lucide-react";
import { getTermDefinition, highlightLegalTerms, calculateReadingLevel, extractKeyPoints, LegalTerm } from "@/lib/legal-terms";

interface ClauseData {
  clause_title?: string;
  content: string;
  plain_english: string;
  is_standard?: boolean;
  confidence?: number;
  legal_summary?: string;
  key_terms?: string[];
  risk_level?: 'high' | 'medium' | 'low';
}

interface PlainEnglishPanelProps {
  clauses: ClauseData[];
}

type ViewMode = 'original' | 'plain' | 'split' | 'summary';

interface TermTooltip {
  term: string;
  definition: LegalTerm;
  x: number;
  y: number;
}

export function PlainEnglishPanel({ clauses }: PlainEnglishPanelProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [expandedClause, setExpandedClause] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<TermTooltip | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [paraphraseLevel, setParaphraseLevel] = useState<'simple' | 'very-simple' | 'business' | 'executive'>('simple');

  // Calculate overall reading level for the contract
  const overallContent = clauses.map(c => c.content).join(' ');
  const readingLevel = calculateReadingLevel(overallContent);

  // Get statistics
  const standardClauses = clauses.filter(c => c.is_standard).length;
  const nonStandardClauses = clauses.length - standardClauses;
  const uniqueTerms = new Set(
    clauses.flatMap(c => c.key_terms || [])
  ).size;

  // Handle term hover for tooltip
  const handleTermHover = (term: string, event: React.MouseEvent) => {
    const definition = getTermDefinition(term);
    if (definition) {
      const rect = event.currentTarget.getBoundingClientRect();
      setActiveTooltip({
        term,
        definition,
        x: rect.left,
        y: rect.bottom + 10
      });
    }
  };

  const handleTermLeave = () => {
    setTimeout(() => setActiveTooltip(null), 300);
  };

  // Copy text to clipboard
  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Generate shareable report
  const generateShareReport = () => {
    const report = clauses.map(c => `
${c.clause_title || 'Untitled Clause'}
=====================================
What it means:
${c.plain_english}

Why it matters:
${c.risk_level === 'high' ? '⚠️ HIGH RISK - Review carefully' : 
  c.risk_level === 'medium' ? '🟡 MEDIUM RISK - Be aware' : 
  '✓ Standard clause - Usually okay'}

Key points:
- ${c.key_terms?.join(', ') || 'See analysis'}

Original text:
${c.content}
`).join('\n---\n');

    navigator.clipboard.writeText(report);
    setCopiedId('report');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Render highlighted content with term definitions
  const renderHighlightedContent = (content: string, isPlain: boolean = false) => {
    const parts = highlightLegalTerms(content);
    
    return parts.map((part, i) => (
      <span key={i}>
        {part.isLegalTerm ? (
          <motion.span
            whileHover={{ scale: 1.02 }}
            onMouseEnter={(e) => handleTermHover(part.text, e)}
            onMouseLeave={handleTermLeave}
            className={`px-1 rounded cursor-help transition-colors ${
              isPlain 
                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
            }`}
            title={part.definition}
          >
            {part.text}
          </motion.span>
        ) : (
          part.text
        )}
      </span>
    ));
  };

  // Single clause card component
  const ClauseCard = ({ clause, index }: { clause: ClauseData; index: number }) => {
    const isExpanded = expandedClause === clause.clause_title;
    const readingLevel = calculateReadingLevel(clause.content);
    const keyPoints = extractKeyPoints(clause.content, clause.plain_english);
    
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className={`bg-white rounded-2xl border-2 overflow-hidden transition-all ${
          clause.risk_level === 'high' 
            ? 'border-red-200 hover:border-red-300' 
            : clause.risk_level === 'medium'
            ? 'border-amber-200 hover:border-amber-300'
            : 'border-slate-200 hover:border-emerald-300'
        }`}
      >
        {/* Header */}
        <div 
          className="p-5 cursor-pointer"
          onClick={() => setExpandedClause(isExpanded ? null : clause.clause_title || `clause-${index}`)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="font-semibold text-slate-900">{clause.clause_title || `Clause ${index + 1}`}</h3>
              
              {/* Risk Badge */}
              {clause.risk_level && (
                <span className={`text-xs font-semibold px-3 py-1 rounded-lg flex items-center gap-1 ${
                  clause.risk_level === 'high' 
                    ? 'bg-red-50 text-red-600 border border-red-100' 
                    : clause.risk_level === 'medium'
                    ? 'bg-amber-50 text-amber-600 border border-amber-100'
                    : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                }`}>
                  {clause.risk_level === 'high' ? <AlertTriangle className="w-3 h-3" /> : 
                   clause.risk_level === 'medium' ? <HelpCircle className="w-3 h-3" /> :
                   <CheckCircle className="w-3 h-3" />}
                  {clause.risk_level} risk
                </span>
              )}
              
              {/* Standard Badge */}
              {clause.is_standard !== undefined && (
                <span className={`text-xs font-medium px-2 py-1 rounded ${
                  clause.is_standard 
                    ? 'bg-emerald-50 text-emerald-600' 
                    : 'bg-amber-50 text-amber-600'
                }`}>
                  {clause.is_standard ? 'Standard' : 'Non-Standard'}
                </span>
              )}
              
              {/* Reading Level */}
              <span className="text-xs text-slate-400 px-2 py-1 bg-slate-50 rounded">
                {readingLevel.level}
              </span>
            </div>
            
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              className="text-slate-400"
            >
              <ChevronRight className="w-5 h-5" />
            </motion.div>
          </div>

          {/* Quick Summary */}
          <div className="mt-3 p-3 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl">
            <p className="text-sm text-slate-700 font-medium leading-relaxed">
              {clause.plain_english}
            </p>
          </div>
        </div>

        {/* Expanded Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-slate-100"
            >
              <div className="p-5 space-y-4">
                {/* View Mode Toggle */}
                <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl">
                  {(['original', 'plain', 'split'] as ViewMode[]).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setViewMode(mode)}
                      className={`flex-1 py-2 px-4 rounded-lg text-xs font-medium transition-all capitalize ${
                        viewMode === mode 
                          ? 'bg-white shadow text-slate-900' 
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {mode === 'original' ? (
                        <span className="flex items-center gap-2 justify-center">
                          <FileText className="w-4 h-4" />
                          Original
                        </span>
                      ) : mode === 'plain' ? (
                        <span className="flex items-center gap-2 justify-center">
                          <AlignLeft className="w-4 h-4" />
                          Plain
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 justify-center">
                          <Columns className="w-4 h-4" />
                          Split
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Content Views */}
                <div className={`${viewMode === 'split' ? 'grid grid-cols-2 gap-4' : ''}`}>
                  {/* Original Text */}
                  {(viewMode === 'original' || viewMode === 'split') && (
                    <div className={`p-4 bg-slate-50 rounded-xl border border-slate-200 ${
                      viewMode === 'split' ? 'col-span-1' : ''
                    }`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-500 uppercase">Original Legal</span>
                        </div>
                        <button
                          onClick={() => handleCopy(clause.content, `original-${index}`)}
                          className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedId === `original-${index}` ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <div className="text-sm text-slate-700 leading-relaxed">
                        {renderHighlightedContent(clause.content, false)}
                      </div>
                    </div>
                  )}

                  {/* Plain English */}
                  {(viewMode === 'plain' || viewMode === 'split') && (
                    <div className={`p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-200 ${
                      viewMode === 'split' ? 'col-span-1' : ''
                    }`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <AlignLeft className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-semibold text-emerald-600 uppercase">Plain English</span>
                        </div>
                        <button
                          onClick={() => handleCopy(clause.plain_english, `plain-${index}`)}
                          className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedId === `plain-${index}` ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-sm text-slate-800 font-medium leading-relaxed">
                        {clause.plain_english}
                      </p>
                    </div>
                  )}
                </div>

                {/* Key Points */}
                {keyPoints.length > 0 && (
                  <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                    <div className="flex items-center gap-2 mb-3">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                      <span className="text-xs font-semibold text-amber-700 uppercase">3 Things You Must Know</span>
                    </div>
                    <ul className="space-y-2">
                      {keyPoints.map((point, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Legal Terms with Definitions */}
                {clause.key_terms && clause.key_terms.length > 0 && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 mb-3">
                      <BookOpen className="w-4 h-4 text-slate-600" />
                      <span className="text-xs font-semibold text-slate-600 uppercase">Key Legal Terms</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {clause.key_terms.map((term, i) => {
                        const definition = getTermDefinition(term);
                        return (
                          <motion.div
                            key={i}
                            whileHover={{ scale: 1.05 }}
                            className="px-3 py-2 bg-white rounded-lg border border-slate-200 cursor-help group"
                          >
                            <span className="text-sm font-medium text-slate-700">{term}</span>
                            {definition && (
                              <div className="absolute z-50 hidden group-hover:block bg-white rounded-xl shadow-xl border border-slate-200 p-3 w-64 mt-2">
                                <p className="text-xs text-slate-500 mb-1">Definition:</p>
                                <p className="text-sm text-slate-700">{definition.definition}</p>
                                <p className="text-xs text-emerald-600 mt-2 font-medium">{definition.plainEnglish}</p>
                                {definition.riskContext && (
                                  <p className="text-xs text-amber-600 mt-1">{definition.riskContext}</p>
                                )}
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Legal Summary */}
                {clause.legal_summary && (
                  <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                    <div className="flex items-center gap-2 mb-3">
                      <Scale className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-semibold text-blue-700 uppercase">Legal Impact</span>
                    </div>
                    <p className="text-sm text-slate-700">{clause.legal_summary}</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => handleCopy(`${clause.clause_title || 'Clause'}\n\nOriginal:\n${clause.content}\n\nPlain English:\n${clause.plain_english}`, `all-${index}`)}
                    className="flex-1 py-2 px-4 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    Copy Both
                  </button>
                  <button
                    onClick={generateShareReport}
                    className="py-2 px-4 bg-slate-100 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
                  >
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header with Stats */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <AlignLeft className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Plain English Translation</h2>
              <p className="text-slate-300 text-sm">Interactive breakdown with term definitions</p>
            </div>
          </div>
          
          {/* Reading Level Indicator */}
          <div className="text-right">
            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Contract Complexity</div>
            <div className="text-3xl font-bold text-emerald-400">{readingLevel.level}</div>
            <div className="text-xs text-slate-400 mt-1">{readingLevel.description}</div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6">
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-2xl font-bold">{clauses.length}</div>
            <div className="text-xs sm:text-sm text-slate-300">Total Clauses</div>
          </div>
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-2xl font-bold text-emerald-400">{standardClauses}</div>
            <div className="text-xs sm:text-sm text-slate-300">Standard</div>
          </div>
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-2xl font-bold text-amber-400">{nonStandardClauses}</div>
            <div className="text-xs sm:text-sm text-slate-300">Non-Standard</div>
          </div>
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-2xl font-bold text-blue-400">{uniqueTerms}</div>
            <div className="text-xs sm:text-sm text-slate-300">Legal Terms</div>
          </div>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={() => setViewMode(viewMode === 'split' ? 'original' : 'split')}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            {viewMode === 'split' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {viewMode === 'split' ? 'Hide Split View' : 'Show Split View'}
          </button>
          <button
            onClick={generateShareReport}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            {copiedId === 'report' ? 'Report Copied!' : 'Share Plain English Report'}
          </button>
          <button className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Paraphrase Level Selector */}
      <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
        <span className="text-sm font-medium text-slate-600">Translation Style:</span>
        <div className="flex items-center gap-2">
          {([
            { value: 'simple', label: 'Simple', desc: 'Clear everyday language' },
            { value: 'very-simple', label: 'Very Simple', desc: 'Basic vocabulary' },
            { value: 'business', label: 'Business', desc: 'Professional tone' },
            { value: 'executive', label: 'Executive', desc: 'High-level summary' }
          ] as const).map(option => (
            <button
              key={option.value}
              onClick={() => setParaphraseLevel(option.value)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                paraphraseLevel === option.value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
              title={option.desc}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clause Cards */}
      <div className="space-y-4">
        {clauses.map((clause, i) => (
          <ClauseCard key={i} clause={clause} index={i} />
        ))}
      </div>

      {/* Term Tooltip */}
      <AnimatePresence>
        {activeTooltip && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="fixed z-50 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 w-80"
            style={{ 
              left: Math.min(activeTooltip.x, window.innerWidth - 350),
              top: activeTooltip.y
            }}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">{activeTooltip.term}</h4>
                <span className="text-xs text-emerald-600 font-medium">Legal Term</span>
              </div>
            </div>
            
            <div className="mb-3 p-3 bg-emerald-50 rounded-xl">
              <p className="text-sm text-emerald-800 font-medium">{activeTooltip.definition.plainEnglish}</p>
            </div>
            
            <p className="text-xs text-slate-600 mb-3">{activeTooltip.definition.definition}</p>
            
            {activeTooltip.definition.riskContext && (
              <div className={`p-3 rounded-xl ${
                activeTooltip.definition.riskContext.includes('HIGH') 
                  ? 'bg-red-50 border border-red-100' 
                  : 'bg-amber-50 border border-amber-100'
              }`}>
                <p className={`text-xs font-medium ${
                  activeTooltip.definition.riskContext.includes('HIGH')
                    ? 'text-red-700'
                    : 'text-amber-700'
                }`}>
                  {activeTooltip.definition.riskContext}
                </p>
              </div>
            )}
            
            {activeTooltip.definition.example && (
              <div className="mt-3 p-3 bg-slate-50 rounded-xl">
                <p className="text-xs text-slate-500 mb-1">Example:</p>
                <p className="text-xs text-slate-700 italic">"{activeTooltip.definition.example}"</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}