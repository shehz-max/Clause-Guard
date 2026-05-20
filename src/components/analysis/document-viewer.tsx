"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Search, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, MapPin, Hash, Copy, ChevronUp, ChevronDown, MessageSquare, ArrowRight, BookOpen, Download } from "lucide-react";

interface Chunk {
  id: string;
  content: string;
  chunk_index: number;
  clause_title?: string;
  page_number?: number;
}

interface Citation {
  index: number;
  chunk_id: string;
  text: string;
  riskLevel?: string;
  clauseType?: string;
}

interface SectionSummary {
  id: string;
  title: string;
  keyPoints: string[];
  riskLevel?: 'high' | 'medium' | 'low';
  plainEnglish: string;
}

interface DocumentViewerProps {
  chunks: Chunk[];
  citations?: Citation[];
  onCitationClick?: (chunkId: string) => void;
  highlightedChunkId?: string | null;
  activeCitationIndex?: number | null;
  onCitationIndexChange?: (index: number | null) => void;
}

export function DocumentViewer({ chunks, citations = [], onCitationClick, highlightedChunkId: externalHighlight, activeCitationIndex, onCitationIndexChange }: DocumentViewerProps) {
  const [internalHighlight, setInternalHighlight] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [citationHistory, setCitationHistory] = useState<number[]>([]);
  const [hoveredChunk, setHoveredChunk] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const chunkRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  const highlightedChunk = externalHighlight || internalHighlight;

  // Get unique pages
  const pages = [...new Set(chunks.map(c => c.page_number || 1))].sort((a, b) => a - b);
  
  // Filter chunks by current page
  const pageChunks = chunks.filter(c => c.page_number === currentPage || (!c.page_number && currentPage === 1));

  // Filter chunks by search term
  const filteredChunks = searchTerm 
    ? pageChunks.filter(c => 
        c.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.clause_title && c.clause_title.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    : pageChunks;

  // Calculate font size based on setting
  const fontSizeMap = { small: 'text-xs', medium: 'text-sm', large: 'text-base' };

  // Handle citation index from chat - highlight the corresponding chunk
  useEffect(() => {
    if (activeCitationIndex !== null && activeCitationIndex !== undefined && citations.length > 0) {
      const citation = citations[activeCitationIndex];
      if (citation) {
        setInternalHighlight(citation.chunk_id);
        setCitationHistory(prev => [...prev.slice(-20), activeCitationIndex]); // Keep last 20
        const chunk = chunks.find(c => c.id === citation.chunk_id);
        if (chunk?.page_number) {
          setCurrentPage(chunk.page_number);
        }
        // Clear highlight after 5 seconds
        setTimeout(() => {
          setInternalHighlight(null);
          if (onCitationIndexChange) onCitationIndexChange(null);
        }, 5000);
      }
    }
  }, [activeCitationIndex, citations, chunks, onCitationIndexChange]);

  // Scroll to chunk when highlighted
  useEffect(() => {
    if (highlightedChunk && chunkRefs.current[highlightedChunk]) {
      chunkRefs.current[highlightedChunk]?.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center' 
      });
    }
  }, [highlightedChunk]);

  // Copy chunk text with citation info
  const copyChunkWithCitation = (chunk: Chunk, index: number) => {
    const text = `[Section ${index + 1}] ${chunk.clause_title || 'Untitled'}\n\n${chunk.content}`;
    navigator.clipboard.writeText(text);
  };

  // Navigate to previous/next citation
  const goToPreviousCitation = () => {
    if (citationHistory.length > 1) {
      const prev = citationHistory[citationHistory.length - 2];
      if (onCitationIndexChange) onCitationIndexChange(prev);
    }
  };

  const goToNextCitation = () => {
    // This would require forward citation tracking
  };

  // Handle citation click
  const handleCitationClick = (citation: Citation) => {
    setInternalHighlight(citation.chunk_id);
    setCitationHistory(prev => [...prev.slice(-20), citation.index]);
    if (onCitationClick) {
      onCitationClick(citation.chunk_id);
    }
    
    // Go to the page containing this chunk
    const chunk = chunks.find(c => c.id === citation.chunk_id);
    if (chunk?.page_number) {
      setCurrentPage(chunk.page_number);
    }
    
    // Clear highlight after 3 seconds
    setTimeout(() => {
      setInternalHighlight(null);
    }, 3000);
  };

  // Find which chunk is cited
  const getChunkByIndex = (index: number): Chunk | undefined => {
    return chunks[index];
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Enhanced Header */}
      <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Source Document</h3>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>{chunks.length} sections</span>
                <span>•</span>
                <span>{pages.length} pages</span>
                {citations.length > 0 && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <Hash className="w-3 h-3" />
                      {citations.length} citations
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          {/* Citation Mini Map Toggle */}
          {citations.length > 0 && (
            <button
              onClick={() => setShowMiniMap(!showMiniMap)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-all flex items-center gap-2 ${
                showMiniMap 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <MapPin className="w-4 h-4" />
              Citation Map
            </button>
          )}
        </div>

        {/* Citation Mini Map */}
        <AnimatePresence>
          {showMiniMap && citations.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mb-4 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-100"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-semibold text-slate-900">Click to navigate citations</span>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={goToPreviousCitation}
                    disabled={citationHistory.length < 2}
                    className="p-1.5 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-50"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-slate-500">
                    {citationHistory.length > 0 ? citationHistory.length : 0} viewed
                  </span>
                  <button 
                    onClick={goToNextCitation}
                    disabled={true}
                    className="p-1.5 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-50"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {citations.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => handleCitationClick(c)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                      activeCitationIndex === c.index
                        ? 'bg-emerald-600 text-white shadow-lg'
                        : 'bg-white text-slate-600 hover:bg-emerald-100 border border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>[{c.index + 1}]</span>
                      {c.riskLevel && (
                        <span className={`w-2 h-2 rounded-full ${
                          c.riskLevel === 'high' ? 'bg-red-500' :
                          c.riskLevel === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'
                        }`} />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Controls Row */}
        <div className="flex items-center justify-between gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search document..."
              className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* View Controls */}
          <div className="flex items-center gap-2">
            {/* Font Size */}
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
              {(['small', 'medium', 'large'] as const).map(size => (
                <button
                  key={size}
                  onClick={() => setFontSize(size)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                    fontSize === size ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {size === 'small' ? 'A' : size === 'medium' ? 'A' : 'A'}
                </button>
              ))}
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
              <button
                onClick={() => setZoomLevel(Math.max(75, zoomLevel - 25))}
                className="p-1.5 rounded hover:bg-white"
                disabled={zoomLevel <= 75}
              >
                <ZoomOut className="w-4 h-4 text-slate-500" />
              </button>
              <span className="px-2 text-xs font-medium text-slate-600">{zoomLevel}%</span>
              <button
                onClick={() => setZoomLevel(Math.min(150, zoomLevel + 25))}
                className="p-1.5 rounded hover:bg-white"
                disabled={zoomLevel >= 150}
              >
                <ZoomIn className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {/* Export */}
            <button className="flex items-center gap-2 px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-xs font-medium hover:bg-slate-200 transition-colors">
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>

        {/* Pagination */}
        {pages.length > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 hover:text-slate-900 hover:border-slate-300 disabled:opacity-50 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Page</span>
              <select
                value={currentPage}
                onChange={(e) => setCurrentPage(parseInt(e.target.value))}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm"
              >
                {pages.map(page => (
                  <option key={page} value={page}>Page {page}</option>
                ))}
              </select>
              <span className="text-xs text-slate-500">of {pages.length}</span>
            </div>
            
            <button
              onClick={() => setCurrentPage(Math.min(pages.length, currentPage + 1))}
              disabled={currentPage === pages.length}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 hover:text-slate-900 hover:border-slate-300 disabled:opacity-50 transition-all"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Document Content with Enhanced Layout */}
      <div 
        ref={scrollRef} 
        className="p-6 space-y-4 max-h-[700px] overflow-y-auto"
        style={{ fontSize: zoomLevel + '%' }}
      >
        {filteredChunks.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <FileText className="w-16 h-16 mx-auto mb-4 text-slate-300" />
            <p className="text-lg font-medium mb-2">No matches found</p>
            <p className="text-sm">Try a different search term</p>
          </div>
        ) : (
          filteredChunks.map((chunk, index) => {
            const isHighlighted = highlightedChunk === chunk.id;
            const isHovered = hoveredChunk === chunk.id;
            const citationIndex = citations.findIndex(c => c.chunk_id === chunk.id);
            const hasCitation = citationIndex !== -1;
            
            return (
              <motion.div
                key={chunk.id}
                ref={(el) => { chunkRefs.current[chunk.id] = el; }}
                initial={{ opacity: 0, y: 10 }}
                animate={{ 
                  opacity: 1, 
                  y: 0,
                  scale: isHighlighted ? 1.02 : 1,
                  boxShadow: isHighlighted 
                    ? '0 10px 40px -10px rgba(13, 148, 136, 0.3)' 
                    : isHovered 
                    ? '0 4px 20px -5px rgba(0, 0, 0, 0.1)' 
                    : '0 1px 3px rgba(0, 0, 0, 0.05)'
                }}
                transition={{ duration: 0.3 }}
                onMouseEnter={() => setHoveredChunk(chunk.id)}
                onMouseLeave={() => setHoveredChunk(null)}
                className={`p-6 rounded-2xl border-2 transition-all cursor-pointer ${
                  isHighlighted 
                    ? 'border-emerald-400 bg-emerald-50/30' 
                    : hasCitation
                    ? 'border-amber-200 bg-amber-50/20 hover:border-amber-300'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
                onClick={() => setInternalHighlight(chunk.id)}
              >
                {/* Chunk Header with Enhanced Info */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    {chunk.clause_title && (
                      <span className="text-sm font-bold px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg flex items-center gap-2">
                        <BookOpen className="w-4 h-4" />
                        {chunk.clause_title}
                      </span>
                    )}
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <span className="font-medium">Section</span>
                      {chunk.chunk_index + 1}
                      {chunk.page_number && (
                        <>
                          <span>•</span>
                          <span>Page {chunk.page_number}</span>
                        </>
                      )}
                    </span>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {/* Copy Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyChunkWithCitation(chunk, index);
                      }}
                      className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                      title="Copy section text"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    
                    {/* Citation Badge */}
                    {hasCitation && (
                      <motion.button
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        whileHover={{ scale: 1.1 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCitationClick(citations[citationIndex]);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-bold hover:bg-emerald-600 transition-colors shadow-sm"
                      >
                        <Hash className="w-3 h-3" />
                        [{citations[citationIndex].index + 1}]
                        <ArrowRight className="w-3 h-3" />
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className={`${fontSizeMap[fontSize]} text-slate-700 leading-relaxed whitespace-pre-wrap`}>
                  {chunk.content}
                </div>
                
                {/* Highlight Animation & Actions */}
                <AnimatePresence>
                  {isHighlighted && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 pt-4 border-t border-emerald-200"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <p className="text-sm text-emerald-700 font-medium">
                            Currently viewing in AI analysis
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              copyChunkWithCitation(chunk, index);
                            }}
                            className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            Copy with citation
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Hover Actions */}
                <AnimatePresence>
                  {isHovered && !isHighlighted && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2"
                    >
                      <button className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        Ask about this
                      </button>
                      <span className="text-slate-300">•</span>
                      <button className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        Get related risks
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Enhanced Footer */}
      <div className="p-4 bg-gradient-to-r from-slate-50 to-white border-t border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span>{filteredChunks.length} sections shown</span>
            <span>•</span>
            <span>{zoomLevel}% zoom</span>
            {highlightedChunk && (
              <>
                <span>•</span>
                <span className="text-emerald-600 font-medium flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Citation active
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Click section to highlight</span>
            <span>•</span>
            <span>Hover for actions</span>
          </div>
        </div>
      </div>
    </div>
  );
}