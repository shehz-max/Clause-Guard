"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { 
  Brain, Upload, FileText, Plus, Trash2, Search, Check, X,
  Clock, Shield, AlertTriangle, CheckCircle, BookOpen, 
  Sparkles, Target, TrendingUp, Database, Layers, RefreshCw,
  Loader2, ChevronRight, ChevronDown, Eye, Edit, Copy
} from "lucide-react";

interface CustomKBEntry {
  id: string;
  title: string;
  content: string;
  category: 'best_practice' | 'negotiation' | 'clause' | 'risk' | 'precedent';
  source_document?: string;
  created_at: string;
  match_count: number;
  last_used?: string;
  is_builtin: boolean;
}

interface CustomKBPanelProps {
  userId?: string;
  onEntrySelect?: (entry: CustomKBEntry) => void;
}

const sampleEntries: CustomKBEntry[] = [
  {
    id: 'kb-1',
    title: 'Standard Liability Cap Language',
    content: 'Neither party\'s aggregate liability shall exceed [2x] the total fees paid in the 12 months preceding the claim. This limitation shall not apply to: (i) breaches of confidentiality; (ii) gross negligence or willful misconduct; (iii) infringement of intellectual property rights.',
    category: 'best_practice',
    created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
    match_count: 45,
    last_used: new Date(Date.now() - 86400000).toISOString(),
    is_builtin: false
  },
  {
    id: 'kb-2',
    title: 'Acceptable Auto-Renewal Terms',
    content: 'This Agreement shall automatically renew for successive [1-year] terms unless either party provides written notice of non-renewal at least [30 days] before the end of the then-current term.',
    category: 'negotiation',
    source_document: 'MSA_Template_2024.pdf',
    created_at: new Date(Date.now() - 20 * 86400000).toISOString(),
    match_count: 38,
    last_used: new Date(Date.now() - 2 * 86400000).toISOString(),
    is_builtin: false
  },
  {
    id: 'kb-3',
    title: 'Data Portability Requirements',
    content: 'Upon termination or expiration of this Agreement, Provider shall, within [30] business days: (a) provide Client with a complete export of all data in a standard, machine-readable format; (b) delete all Client data from Provider\'s systems; (c) provide written confirmation of deletion.',
    category: 'clause',
    source_document: 'CloudServices_Contract.pdf',
    created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
    match_count: 22,
    is_builtin: false
  },
  {
    id: 'kb-4',
    title: 'Unlimited Liability Red Flags',
    content: 'Watch for: "Contractor shall indemnify Client for all claims, damages, and expenses" - This language has no cap and is routinely voided by courts. Response: "Our standard liability cap of 2x annual fees is industry standard and has been upheld in court."',
    category: 'risk',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
    match_count: 67,
    last_used: new Date(Date.now() - 3600000).toISOString(),
    is_builtin: false
  },
  {
    id: 'kb-5',
    title: 'Healthcare SaaS Best Practices',
    content: 'For healthcare technology contracts: Include HIPAA Business Associate Agreement (BAA). Require 24-hour breach notification. Specify data retention period (typically 6 years). Include audit rights clause.',
    category: 'precedent',
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
    match_count: 15,
    is_builtin: false
  }
];

function KBEntryCard({ entry, onEdit, onDelete, onCopy }: {
  entry: CustomKBEntry;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  
  const categoryIcons = {
    'best_practice': <CheckCircle className="w-4 h-4" />,
    'negotiation': <Target className="w-4 h-4" />,
    'clause': <FileText className="w-4 h-4" />,
    'risk': <AlertTriangle className="w-4 h-4" />,
    'precedent': <BookOpen className="w-4 h-4" />
  };
  
  const categoryColors = {
    'best_practice': 'bg-emerald-100 text-emerald-600',
    'negotiation': 'bg-purple-100 text-purple-600',
    'clause': 'bg-blue-100 text-blue-600',
    'risk': 'bg-amber-100 text-amber-600',
    'precedent': 'bg-slate-100 text-slate-600'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-emerald-200 transition-all"
    >
      <div 
        className="p-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${categoryColors[entry.category]}`}>
              {categoryIcons[entry.category]}
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{entry.title}</h4>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                <span className="capitalize">{entry.category.replace('_', ' ')}</span>
                {entry.source_document && (
                  <>
                    <span>•</span>
                    <span className="truncate max-w-[150px]">{entry.source_document}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-xs px-2 py-1 bg-slate-100 text-slate-600 rounded font-medium">
              {entry.match_count} matches
            </span>
            {entry.is_builtin && (
              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-600 rounded font-medium">
                Built-in
              </span>
            )}
            <motion.div
              animate={{ rotate: expanded ? 90 : 0 }}
              className="text-slate-400"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.div>
          </div>
        </div>
      </div>
      
      {expanded && (
        <div className="border-t border-slate-100 p-4 bg-slate-50">
          <p className="text-sm text-slate-700 leading-relaxed mb-4 whitespace-pre-wrap">
            {entry.content}
          </p>
          
          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-400">
              Created {new Date(entry.created_at).toLocaleDateString()}
              {entry.last_used && ` • Last used ${new Date(entry.last_used).toLocaleDateString()}`}
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); onCopy(); }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
              {!entry.is_builtin && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); onEdit(); }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1"
                  >
                    <Edit className="w-3 h-3" />
                    Edit
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function UploadDocumentModal({ onClose, onUpload }: {
  onClose: () => void;
  onUpload: (file: File) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) setSelectedFile(file);
  };
  
  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    onUpload(selectedFile);
    setUploading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6"
      >
        <h3 className="text-xl font-bold text-slate-900 mb-4">Upload Contract to Custom KB</h3>
        
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById('file-input')?.click()}
          className={`p-8 border-2 border-dashed rounded-xl text-center cursor-pointer transition-all ${
            dragOver ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 hover:border-emerald-200'
          }`}
        >
          <Upload className={`w-12 h-12 mx-auto mb-4 ${dragOver ? 'text-emerald-500' : 'text-slate-300'}`} />
          <p className="text-slate-600 font-medium">Drop contract here or click to browse</p>
          <p className="text-xs text-slate-400 mt-2">PDF, DOCX, or TXT files supported</p>
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="hidden"
          />
        </div>
        
        {selectedFile && (
          <div className="mt-4 p-3 bg-slate-50 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-slate-500" />
              <span className="text-sm text-slate-700">{selectedFile.name}</span>
            </div>
            <button
              onClick={() => setSelectedFile(null)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        
        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
            className="flex-1 py-2.5 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? 'Processing...' : 'Upload & Analyze'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export function CustomKBPanel({ userId = 'user-1', onEntrySelect }: CustomKBPanelProps) {
  const [entries, setEntries] = useState<CustomKBEntry[]>(sampleEntries);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [training, setTraining] = useState(false);
  
  const filteredEntries = entries.filter(entry => {
    if (filterCategory !== 'all' && entry.category !== filterCategory) return false;
    if (searchQuery) {
      return entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
             entry.content.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });
  
  const stats = {
    totalEntries: entries.length,
    customEntries: entries.filter(e => !e.is_builtin).length,
    totalMatches: entries.reduce((sum, e) => sum + e.match_count, 0),
    categories: [...new Set(entries.map(e => e.category))].length
  };

  const handleDelete = (id: string) => {
    setEntries(entries.filter(e => e.id !== id));
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleRetrain = async () => {
    setTraining(true);
    await new Promise(resolve => setTimeout(resolve, 3000));
    setTraining(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Brain className="w-7 h-7 text-purple-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Custom Knowledge Base</h2>
              <p className="text-slate-300 text-sm">Train AI on your company's contract history</p>
            </div>
          </div>
          
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Upload Contract
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-2xl font-bold">{stats.totalEntries}</div>
            <div className="text-sm text-slate-400">Total Entries</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl text-center">
            <div className="text-2xl font-bold text-purple-400">{stats.customEntries}</div>
            <div className="text-sm text-slate-400">Custom</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl text-center">
            <div className="text-2xl font-bold text-emerald-400">{stats.totalMatches}</div>
            <div className="text-sm text-slate-400">AI Matches</div>
          </div>
          <div className="p-4 bg-white/10 rounded-xl text-center">
            <div className="text-2xl font-bold text-blue-400">{stats.categories}</div>
            <div className="text-sm text-slate-400">Categories</div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-2xl border border-purple-100 p-4 sm:p-6">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-600" />
          How Custom KB Works
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-purple-200 flex items-center justify-center text-purple-600 font-bold shrink-0">
              1
            </div>
            <div>
              <h4 className="font-medium text-slate-900">Upload Contracts</h4>
              <p className="text-sm text-slate-600 mt-1">Add your past contracts to teach the AI your standards</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-purple-200 flex items-center justify-center text-purple-600 font-bold shrink-0">
              2
            </div>
            <div>
              <h4 className="font-medium text-slate-900">AI Learns</h4>
              <p className="text-sm text-slate-600 mt-1">System extracts best practices, standard clauses, and negotiation language</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-purple-200 flex items-center justify-center text-purple-600 font-bold shrink-0">
              3
            </div>
            <div>
              <h4 className="font-medium text-slate-900">Better Analysis</h4>
              <p className="text-sm text-slate-600 mt-1">New contracts are compared against YOUR standards, not just industry norms</p>
            </div>
          </div>
        </div>
        
        <div className="mt-4 p-4 bg-white rounded-xl border border-purple-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-medium text-slate-900">Your Data, Your Privacy</h4>
                <p className="text-sm text-slate-600">Custom KB entries are private to your organization and never shared</p>
              </div>
            </div>
            <button
              onClick={handleRetrain}
              disabled={training}
              className="px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-xl hover:bg-amber-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {training ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {training ? 'Retraining...' : 'Retrain AI'}
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search knowledge base..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400"
          />
        </div>
        
        <div className="flex items-center gap-2">
          {(['all', 'best_practice', 'negotiation', 'clause', 'risk', 'precedent'] as const).map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all capitalize ${
                filterCategory === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {cat === 'all' ? 'All' : cat.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Entries List */}
      <div className="space-y-4">
        {filteredEntries.map(entry => (
          <KBEntryCard
            key={entry.id}
            entry={entry}
            onEdit={() => console.log('Edit:', entry.id)}
            onDelete={() => handleDelete(entry.id)}
            onCopy={() => handleCopy(entry.content)}
          />
        ))}
        
        {filteredEntries.length === 0 && (
          <div className="text-center py-16 bg-slate-50 rounded-2xl">
            <Database className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">No entries found. Upload a contract to get started!</p>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadDocumentModal
          onClose={() => setShowUploadModal(false)}
          onUpload={(file) => console.log('Uploaded:', file.name)}
        />
      )}
    </div>
  );
}