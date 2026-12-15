"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ExternalLink } from "lucide-react";

interface CitationModalProps {
  isOpen: boolean;
  onClose: () => void;
  citationIndex: number | null;
  citationText: string;
  children: React.ReactNode;
}

export function CitationModal({ isOpen, onClose, citationIndex, citationText, children }: CitationModalProps) {
  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }
    
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
          />
          
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-4 md:inset-8 lg:inset-12 bg-white rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[#e2ded2] bg-[#f4f2ec]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e7f2ea] to-[#fdf0f2] border border-[#e7f2ea] flex items-center justify-center text-[#1e7a44]">
                  {citationIndex !== null ? (
                    <span className="text-sm font-bold">[{citationIndex + 1}]</span>
                  ) : (
                    <ExternalLink className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-[#171b22]">Document Source</h3>
                  <p className="text-xs text-[#5c6470]">View the original contract text</p>
                </div>
              </div>
              
              <button
                onClick={onClose}
                className="p-2 text-[#8a919d] hover:text-[#3d4450] hover:bg-[#f4f2ec] rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {/* Citation Context */}
            {citationText && (
              <div className="px-4 py-3 bg-blue-50 border-b border-blue-100">
                <p className="text-sm text-blue-700 italic">
                  "{citationText.length > 200 ? citationText.substring(0, 200) + '...' : citationText}"
                </p>
              </div>
            )}
            
            {/* Content */}
            <div className="flex-1 overflow-auto">
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}