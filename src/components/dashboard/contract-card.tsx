"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { FileText, ShieldAlert, Clock, ArrowRight, Trash2, MoreHorizontal } from "lucide-react";
import Link from "next/link";

export interface Contract {
  id: string;
  filename: string;
  status: 'pending' | 'processing' | 'analyzed' | 'failed';
  created_at: string;
  analyses?: { overall_risk_score: number; risk_level: string }[];
}

interface ContractCardProps {
  contract: Contract;
  onDelete?: (id: string) => void;
}

export function ContractCard({ contract, onDelete }: ContractCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  
  const isAnalyzed = contract.status === 'analyzed';
  const analysis = isAnalyzed && contract.analyses && contract.analyses.length > 0 ? contract.analyses[0] : null;
  
  const score = analysis?.overall_risk_score ?? 0;
  const isHighRisk = score < 50;
  const isMedRisk = score >= 50 && score < 80;
  
  const dateStr = new Date(contract.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this contract? This action cannot be undone.')) {
      return;
    }
    
    setIsDeleting(true);
    
    try {
      const response = await fetch(`/api/contracts/${contract.id}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete contract');
      }
      
      onDelete?.(contract.id);
    } catch (error: any) {
      alert(error.message || 'Failed to delete contract');
    } finally {
      setIsDeleting(false);
      setShowConfirm(false);
      setShowMenu(false);
    }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className="group relative bg-white rounded-xl border border-[#e2ded2] hover:border-[#d8d3c6] overflow-hidden"
    >
      <Link href={contract.status === 'analyzed' ? `/contract/${contract.id}` : '#'} className="block p-6">
        <div className="flex justify-between items-start mb-5">
          <div className="w-12 h-12 bg-[#f4f2ec] rounded-lg flex items-center justify-center text-[#0a0d12] group-hover:bg-[#0a0d12] group-hover:text-white transition-colors">
            <FileText className="w-5 h-5" />
          </div>
          
          <div className="flex items-center gap-2">
            {isAnalyzed && analysis ? (
              <div className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 ${
                isHighRisk ? 'bg-[#fdf0f2] text-[#c8102e]' : 
                isMedRisk ? 'bg-[#f7ecd4] text-[#9a6206]' : 'bg-[#e7f2ea] text-[#1e7a44]'
              }`}>
                <div className={`w-2 h-2 rounded-full ${isHighRisk ? 'bg-[#c8102e] animate-pulse' : isMedRisk ? 'bg-[#9a6206]' : 'bg-[#1e7a44]'}`} />
                {score.toFixed(0)}
              </div>
            ) : contract.status === 'failed' ? (
              <div className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#fdf0f2] text-[#c8102e] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Failed
              </div>
            ) : (
              <div className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#f4f2ec] text-[#5c6470] flex items-center gap-1.5">
                <Clock className="w-3 h-3 animate-spin" style={{ animationDuration: '2s' }} />
                {contract.status}
              </div>
            )}
            
            <button 
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              className="p-1.5 rounded-lg hover:bg-[#f4f2ec] transition-colors opacity-0 group-hover:opacity-100"
            >
              <MoreHorizontal className="w-4 h-4 text-[#8a919d]" />
            </button>
          </div>
        </div>

        <h3 className="font-semibold text-[#171b22] text-base mb-3 line-clamp-2 leading-tight" title={contract.filename}>
          {contract.filename}
        </h3>
        
        <p className="text-sm text-[#5c6470] flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d8d3c6]" />
          {dateStr}
        </p>

        <div className="mt-5 pt-4 border-t border-[#f4f2ec] flex items-center justify-between">
          <span className="text-sm font-medium text-[#a30d26]">View Report</span>
          <ArrowRight className="w-4 h-4 text-[#8a919d] group-hover:text-[#a30d26] group-hover:translate-x-1 transition-all" />
        </div>
      </Link>

      {showMenu && (
        <>
          <div 
            className="fixed inset-0 z-10" 
            onClick={(e) => {
              e.preventDefault();
              setShowMenu(false);
            }}
          />
          <div className="absolute right-4 top-16 z-20 bg-white rounded-lg shadow-lg border border-[#e2ded2] py-1 min-w-[140px]">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowConfirm(true);
                setShowMenu(false);
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-[#c8102e] hover:bg-[#fdf0f2] flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          </div>
        </>
      )}

      {showConfirm && (
        <>
          <div 
            className="fixed inset-0 z-30 bg-black/20 flex items-center justify-center p-4"
            onClick={(e) => {
              e.preventDefault();
              setShowConfirm(false);
            }}
          >
            <div 
              className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 bg-[#fdf0f2] rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-[#c8102e]" />
              </div>
              <h3 className="text-lg font-bold text-[#171b22] text-center mb-2">Delete Contract?</h3>
              <p className="text-sm text-[#5c6470] text-center mb-6">
                This will permanently delete "{contract.filename}" and all associated analysis data. This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    setShowConfirm(false);
                  }}
                  className="flex-1 px-4 py-2.5 bg-[#f4f2ec] text-[#3d4450] font-medium rounded-lg hover:bg-[#e2ded2] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2.5 bg-[#c8102e] text-white font-medium rounded-lg hover:bg-[#c8102e] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}