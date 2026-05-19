"use client";

import { useChat } from "ai/react";
import { Send, Bot, User, Loader2, Sparkles, MessageSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: Date;
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  }).format(date);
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

export function ChatInterface({ documentId }: { documentId: string }) {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: "/api/chat",
    body: { documentId }
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    if (messages.length > 0) {
      setShowSuggestions(false);
    }
  }, [messages, isLoading]);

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
        {messages.map((m, i) => (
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
                {/* Role indicator */}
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
                </div>
                
                {/* Message Content */}
                <div className="text-sm leading-relaxed whitespace-pre-wrap">
                  {m.content.split(/(\[\d+\])/g).map((part, idx) => {
                    if (part.match(/\[\d+\]/)) {
                      return (
                        <motion.span 
                          key={idx} 
                          initial={{ scale: 0.8 }}
                          animate={{ scale: 1 }}
                          className={`inline-flex items-center justify-center mx-0.5 px-2 py-0.5 text-xs font-bold rounded-lg ${
                            m.role === 'user' 
                              ? 'bg-white/20 text-white' 
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {part}
                        </motion.span>
                      );
                    }
                    return <span key={idx}>{part}</span>;
                  })}
                </div>
              </div>
              
              {/* Timestamp */}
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
        ))}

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
          AI responses are generated based on document content. Always verify with legal counsel.
        </p>
      </div>
    </div>
  );
}