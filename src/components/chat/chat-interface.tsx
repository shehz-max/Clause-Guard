"use client";

import { useChat } from "ai/react";
import { Send, Bot, User, Loader2, Sparkles, MessageSquare, ExternalLink, Bookmark, Star, Copy, ChevronLeft, ChevronRight, MapPin, Hash } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: Date;
}

interface CitationInfo {
  index: number;
  text: string;
  page: number;
  clauseType?: string;
  riskLevel?: string;
}

interface BookmarkItem {
  citationIndex: number;
  messageId: string;
  text: string;
  timestamp: Date;
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  }).format(date);
}

function CitationPopover({ citation, onClose, onNavigate }: { citation: CitationInfo; onClose: () => void; onNavigate: (index: number) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      className="absolute z-50 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 w-80 top-full mt-2 left-0"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
            <span className="text-sm font-bold text-emerald-700">[{citation.index + 1}]</span>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Source Document</div>
            {citation.clauseType && (
              <span className="text-xs text-emerald-600">{citation.clauseType}</span>
            )}
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <ExternalLink className="w-4 h-4" />
        </button>
      </div>
      
      <div className="bg-slate-50 rounded-xl p-3 mb-3">
        <p className="text-xs text-slate-500 mb-1">Referenced text:</p>
        <p className="text-sm text-slate-700 leading-relaxed line-clamp-3">
          "{citation.text}"
        </p>
      </div>
      
      <div className="flex items-center gap-2">
        {citation.page && (
          <span className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded-lg flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            Page {citation.page}
          </span>
        )}
        {citation.riskLevel && (
          <span className={`text-xs px-2 py-1 rounded-lg ${
            citation.riskLevel === 'high' ? 'bg-red-50 text-red-600' :
            citation.riskLevel === 'medium' ? 'bg-amber-50 text-amber-600' :
            'bg-emerald-50 text-emerald-600'
          }`}>
            {citation.riskLevel} risk
          </span>
        )}
      </div>
      
      <div className="mt-3 pt-3 border-t border-slate-100 flex gap-2">
        <button
          onClick={() => {
            onNavigate(citation.index);
            onClose();
          }}
          className="flex-1 px-3 py-2 bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-emerald-700 transition-colors"
        >
          View in Document
        </button>
        <button className="px-3 py-2 bg-slate-100 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-200 transition-colors flex items-center gap-1">
          <Bookmark className="w-3 h-3" />
          Bookmark
        </button>
      </div>
    </motion.div>
  );
}

function CitationMiniMap({ citations, onSelect, activeIndex }: { citations: CitationInfo[]; onSelect: (index: number) => void; activeIndex: number | null }) {
  if (citations.length === 0) return null;
  
  return (
    <div className="flex items-center gap-1 p-2 bg-slate-50 rounded-lg">
      <Hash className="w-3 h-3 text-slate-400" />
      <span className="text-xs text-slate-500 mr-2">Citations:</span>
      {citations.map((c, i) => (
        <button
          key={i}
          onClick={() => onSelect(i)}
          className={`w-6 h-6 text-xs font-bold rounded transition-all ${
            activeIndex === i
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-slate-600 hover:bg-emerald-100 border border-slate-200'
          }`}
        >
          {c.index + 1}
        </button>
      ))}
    </div>
  );
}

function BookmarksPanel({ bookmarks, onSelect }: { bookmarks: BookmarkItem[]; onSelect: (citationIndex: number, messageId: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <AnimatePresence>
      {bookmarks.length > 0 && (
        <div className="relative">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-2 px-3 py-2 bg-amber-50 text-amber-600 text-xs font-medium rounded-lg hover:bg-amber-100 transition-colors"
          >
            <Bookmark className="w-4 h-4" />
            {bookmarks.length} Bookmarks
            <ChevronRight className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
          </button>
          
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute top-full right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 w-64 max-h-64 overflow-y-auto z-50"
            >
              <div className="p-3 border-b border-slate-100">
                <h4 className="text-sm font-semibold text-slate-900">Saved Citations</h4>
              </div>
              <div className="p-2">
                {bookmarks.map((b, i) => (
                  <button
                    key={i}
                    onClick={() => onSelect(b.citationIndex, b.messageId)}
                    className="w-full text-left p-2 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-emerald-600">[{b.citationIndex + 1}]</span>
                      <span className="text-xs text-slate-400">{formatTime(b.timestamp)}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{b.text}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex justify-start"
    >
      <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-4 flex items-center gap-2 shadow-sm">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 bg-emerald-500 rounded-full"
              animate={{ 
                y: [0, -4, 0],
                opacity: [0.5, 1, 0.5]
              }}
              transition={{ 
                duration: 0.6, 
                repeat: Infinity, 
                delay: i * 0.15,
                ease: "easeInOut"
              }}
            />
          ))}
        </div>
        <span className="text-xs text-slate-400 ml-2">ClauseGuard is analyzing...</span>
      </div>
    </motion.div>
  );
}

interface CitationButtonProps {
  citation: string;
  index: number;
  onClick: () => void;
  onHover: (index: number | null) => void;
  isActive: boolean;
  citationInfo?: CitationInfo;
}

function CitationButton({ citation, index, onClick, onHover, isActive, citationInfo }: CitationButtonProps) {
  const [showPopover, setShowPopover] = useState(false);
  
  return (
    <div className="relative inline-block">
      <motion.button
        whileHover={{ scale: 1.08, y: -2 }}
        whileTap={{ scale: 0.95 }}
        onClick={onClick}
        onMouseEnter={() => {
          onHover(index);
          setShowPopover(true);
        }}
        onMouseLeave={() => {
          setTimeout(() => setShowPopover(false), 200);
        }}
        className={`inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 text-xs font-bold rounded-lg transition-all cursor-pointer group ${
          isActive 
            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
        }`}
        title="Click to view source in document"
      >
        {citation}
        <ExternalLink className={`w-3 h-3 transition-opacity ${isActive ? 'text-white/80' : 'opacity-0 group-hover:opacity-100'}`} />
        
        {/* Hover indicator ring */}
        <motion.div
          className="absolute -inset-1 rounded-lg border-2 border-emerald-400 opacity-0"
          animate={{ scale: isActive ? [1, 1.1, 1] : [1, 1.05, 1], opacity: isActive ? [1, 0.5, 1] : [0, 1, 0] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      </motion.button>
      
      {/* Popover */}
      {showPopover && citationInfo && (
        <CitationPopover 
          citation={citationInfo} 
          onClose={() => setShowPopover(false)}
          onNavigate={onClick}
        />
      )}
    </div>
  );
}

export function ChatInterface({ documentId, highlightedChunkId }: { documentId: string, highlightedChunkId?: string | null }) {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: "/api/chat",
    body: { documentId }
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [hoveredCitation, setHoveredCitation] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [citationsMap, setCitationsMap] = useState<Record<string, CitationInfo[]>>({});
  const [showCitationSidebar, setShowCitationSidebar] = useState(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    if (messages.length > 0) {
      setShowSuggestions(false);
    }
  }, [messages, isLoading]);

  // Parse citations from message content
  const parseCitations = useCallback((content: string): CitationInfo[] => {
    const citations: CitationInfo[] = [];
    const regex = /\[(\d+)\]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const index = parseInt(match[1]) - 1;
      // Extract surrounding context for the citation
      const start = Math.max(0, match.index - 50);
      const end = Math.min(content.length, match.index + match[0].length + 50);
      const text = content.substring(start, end).replace(/\n/g, ' ').trim();
      citations.push({
        index,
        text: text.length > 100 ? text.substring(0, 100) + '...' : text,
        page: Math.floor(index / 5) + 1, // Estimate page based on citation index
      });
    }
    return citations;
  }, []);

  // Update citations map when messages change
  useEffect(() => {
    const newMap: Record<string, CitationInfo[]> = {};
    messages.forEach(m => {
      if (m.role === 'assistant') {
        newMap[m.id] = parseCitations(m.content);
      }
    });
    setCitationsMap(newMap);
  }, [messages, parseCitations]);

  // Handle citation click - emit to parent to highlight in document viewer
  const handleCitationClick = (citationIndex: number) => {
    setActiveCitation(citationIndex);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('citation-click', { 
        detail: { citationIndex } 
      }));
    }
  };

  // Bookmark a citation
  const toggleBookmark = (citationIndex: number, messageId: string) => {
    const existing = bookmarks.find(b => b.citationIndex === citationIndex && b.messageId === messageId);
    if (existing) {
      setBookmarks(bookmarks.filter(b => b !== existing));
    } else {
      const message = messages.find(m => m.id === messageId);
      const citations = citationsMap[messageId] || [];
      const citation = citations.find(c => c.index === citationIndex);
      if (citation) {
        setBookmarks([...bookmarks, {
          citationIndex,
          messageId,
          text: citation.text,
          timestamp: new Date()
        }]);
      }
    }
  };

  // Copy citation to clipboard with formatted text
  const copyCitationWithContext = (citationIndex: number, messageId: string) => {
    const citation = (citationsMap[messageId] || [])[citationIndex];
    if (citation) {
      const text = `[${citationIndex + 1}] ${citation.text}`;
      navigator.clipboard.writeText(text);
    }
  };

  // Get current message's citations
  const currentMessageCitations = (messageId: string): CitationInfo[] => {
    return citationsMap[messageId] || [];
  };

  const suggestedQuestions = [
    { label: "Termination clauses", icon: "⚖️" },
    { label: "Payment terms", icon: "💰" },
    { label: "Liability limits", icon: "🛡️" },
    { label: "Confidentiality", icon: "🔒" }
  ];

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 via-white to-emerald-50/30">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-slate-200/60 px-6 py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div 
              className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Bot className="w-6 h-6" />
              <motion.div
                className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white"
                animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            </motion.div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">ClauseGuard Copilot</h3>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-emerald-500 rounded-full" />
                <p className="text-sm text-slate-500">AI-powered contract analysis</p>
              </div>
            </div>
          </div>
          
          {/* Citation Controls */}
          <div className="flex items-center gap-3">
            {/* Citation Mini Map */}
            <CitationMiniMap 
              citations={Object.values(citationsMap).flat().slice(0, 20)}
              onSelect={handleCitationClick}
              activeIndex={activeCitation}
            />
            
            {/* Bookmarks */}
            <BookmarksPanel 
              bookmarks={bookmarks}
              onSelect={(citationIndex, messageId) => {
                setActiveCitation(citationIndex);
                window.dispatchEvent(new CustomEvent('citation-click', { 
                  detail: { citationIndex } 
                }));
              }}
            />
            
            {/* Active Citation Indicator */}
            <AnimatePresence>
              {activeCitation !== null && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-100 rounded-lg text-sm"
                >
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700 font-medium">Viewing source [{activeCitation + 1}]</span>
                  <button 
                    onClick={() => setActiveCitation(null)}
                    className="text-emerald-500 hover:text-emerald-700 ml-1"
                  >
                    ×
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8 space-y-6">
        {/* Empty State / Suggestions */}
        <AnimatePresence mode="wait">
          {messages.length === 0 && showSuggestions && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full flex flex-col items-center justify-center -mt-8"
            >
              <motion.div 
                className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-100 to-teal-100 flex items-center justify-center mb-6 shadow-lg"
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                <MessageSquare className="w-10 h-10 text-emerald-600" />
              </motion.div>
              
              <h3 className="text-xl font-semibold text-slate-800 mb-2">
                What would you like to know?
              </h3>
              <p className="text-slate-500 mb-8 text-center max-w-md">
                Ask anything about your contract — from specific clauses to overall risk assessment
              </p>
              
              <div className="grid grid-cols-2 gap-3 max-w-lg w-full">
                {suggestedQuestions.map((q, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      handleInputChange({ target: { value: q.label } } as any);
                      setShowSuggestions(false);
                    }}
                    className="group px-5 py-4 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 hover:shadow-lg transition-all text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{q.icon}</span>
                      <span className="text-sm font-medium text-slate-700 group-hover:text-emerald-600 transition-colors">
                        {q.label}
                      </span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chat Messages */}
        {messages.map((m, i) => {
          const messageCitations = currentMessageCitations(m.id);
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] ${m.role === 'user' ? 'order-2' : 'order-1'}`}>
                {/* Message Bubble */}
                <div className={`rounded-2xl px-5 py-4 shadow-sm ${
                  m.role === 'user' 
                    ? 'bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-500 text-white rounded-tr-md' 
                    : 'bg-white border border-slate-200 rounded-tl-md'
                }`}>
                  {/* Role indicator with citation count */}
                  <div className={`flex items-center gap-2 mb-3 pb-2 border-b ${
                    m.role === 'user' ? 'border-white/20' : 'border-slate-100'
                  }`}>
                    {m.role === 'user' ? (
                      <User className={`w-4 h-4 text-white/80`} />
                    ) : (
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                    )}
                    <span className={`text-xs font-medium ${
                      m.role === 'user' ? 'text-white/80' : 'text-slate-500'
                    }`}>
                      {m.role === 'user' ? 'You' : 'ClauseGuard'}
                    </span>
                    
                    {/* Citation count badge */}
                    {m.role === 'assistant' && messageCitations.length > 0 && (
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                          <Hash className="w-3 h-3" />
                          {messageCitations.length} citations
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Hover [1] for preview
                        </span>
                      </div>
                    )}
                  </div>
                  
                  {/* Message Content with Interactive Citations */}
                  <div className="text-sm leading-relaxed whitespace-pre-wrap">
                    {m.content.split(/(\[\d+\])/g).map((part, idx) => {
                      const citationMatch = part.match(/\[(\d+)\]/);
                      if (citationMatch) {
                        const citationIndex = parseInt(citationMatch[1]) - 1;
                        const citationInfo = messageCitations.find(c => c.index === citationIndex);
                        return (
                          <CitationButton
                            key={idx}
                            citation={part}
                            index={citationIndex}
                            onClick={() => handleCitationClick(citationIndex)}
                            onHover={setHoveredCitation}
                            isActive={activeCitation === citationIndex}
                            citationInfo={citationInfo}
                          />
                        );
                      }
                      return <span key={idx}>{part}</span>;
                    })}
                  </div>
                  
                  {/* Message Actions (for AI responses with citations) */}
                  {m.role === 'assistant' && messageCitations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1 transition-colors">
                        <Copy className="w-3 h-3" />
                        Copy with citations
                      </button>
                      <span className="text-slate-300">•</span>
                      <button className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1 transition-colors">
                        <MapPin className="w-3 h-3" />
                        View all in document
                      </button>
                    </div>
                  )}
                </div>
                
                {/* Timestamp with citation indicator */}
                <div className={`flex items-center gap-2 mt-2 text-xs text-slate-400 ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}>
                  {m.createdAt && (
                    <>
                      <span>{formatTime(new Date(m.createdAt))}</span>
                      {m.role === 'user' && (
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                      )}
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Typing Indicator */}
        {isLoading && <TypingIndicator />}
      </div>

      {/* Input Area */}
      <div className="bg-white/80 backdrop-blur-sm border-t border-slate-200/60 p-6">
        <form onSubmit={handleSubmit} className="relative">
          <input
            value={input}
            onChange={(e) => {
              handleInputChange(e);
              setShowSuggestions(false);
            }}
            placeholder="Ask about your contract..."
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 pr-14 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all placeholder:text-slate-400"
            disabled={isLoading}
          />
          <motion.button 
            type="submit" 
            disabled={isLoading || !input.trim()}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-gradient-to-br from-emerald-600 to-emerald-500 text-white rounded-xl flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-emerald-500/30 transition-all"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </motion.button>
        </form>
        
        <p className="text-xs text-slate-400 text-center mt-3">
          Hover citations [1] for preview • Click to jump to source • Bookmark important findings
        </p>
      </div>
    </div>
  );
}