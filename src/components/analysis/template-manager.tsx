"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus, X, Grid, List, SlidersHorizontal } from "lucide-react";
import { contractTemplates, ContractTemplate } from "@/lib/contract-templates";

interface TemplateManagerProps {
  onTemplateSelect?: (template: ContractTemplate) => void;
  onTemplateCreate?: () => void;
}

function TemplateCard({ template, onClick, onPreview }: { 
  template: ContractTemplate; 
  onClick: () => void;
  onPreview: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  
  const categoryLabels: Record<string, string> = {
    'nda': 'NDA',
    'dpa': 'Data Protection',
    'msa': 'Master Service',
    'sla': 'Service Level',
    'employment': 'Employment',
    'lease': 'Lease',
    'service': 'Service',
    'licensing': 'Licensing'
  };
  
  const complexityColors = {
    'simple': 'bg-[#e7f2ea] text-[#1e7a44]',
    'medium': 'bg-[#f7ecd4] text-[#9a6206]',
    'complex': 'bg-[#fdf0f2] text-red-700'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-[#e2ded2] overflow-hidden hover:border-[#e5b6bd] hover:shadow-lg transition-all cursor-pointer group"
    >
      <div className="p-4 sm:p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 sm:w-12 h-10 sm:h-12 bg-[#fdf0f2] rounded-xl flex items-center justify-center">
            <span className="text-xl sm:text-2xl">📄</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-1 text-xs font-medium rounded-lg ${complexityColors[template.complexity as keyof typeof complexityColors]}`}>
              {template.complexity}
            </span>
            {template.popularity > 80 && (
              <span className="px-2 py-1 text-xs font-medium rounded-lg bg-[#f7ecd4] text-[#9a6206]">
                Popular
              </span>
            )}
          </div>
        </div>
        
        <h3 className="font-semibold text-[#171b22] mb-2 line-clamp-1 text-sm sm:text-base">{template.name}</h3>
        <p className="text-xs sm:text-sm text-[#5c6470] mb-4 line-clamp-2 leading-relaxed">{template.description}</p>
        
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="px-2 py-1 text-xs font-medium rounded-lg bg-[#f4f2ec] text-[#3d4450]">
            {categoryLabels[template.category] || template.category}
          </span>
          <span className="text-xs text-[#8a919d]">
            {template.industry.slice(0, 2).join(', ')}
          </span>
        </div>
      </div>
      
      <div className="px-4 pb-4 flex gap-2">
        <button
          onClick={(e) => { e.stopPropagation(); onPreview(); }}
          className="flex-1 py-2.5 border border-[#e2ded2] text-[#3d4450] font-medium rounded-xl hover:bg-[#f4f2ec] transition-colors flex items-center justify-center gap-2 min-h-[44px]"
        >
          <Search className="w-4 h-4" />
          Preview
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          className="flex-1 py-2.5 bg-[#c8102e] text-white font-medium rounded-xl hover:bg-[#a30d26] transition-colors flex items-center justify-center gap-2 min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          Use
        </button>
      </div>
    </motion.div>
  );
}

function TemplatePreviewModal({ template, onClose }: { template: ContractTemplate; onClose: () => void }) {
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
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-[#e2ded2]">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[#171b22]">{template.name}</h3>
            <p className="text-sm text-[#5c6470]">{template.description}</p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-lg hover:bg-[#f4f2ec] flex items-center justify-center min-w-[44px] min-h-[44px]"
          >
            <X className="w-5 h-5 text-[#5c6470]" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="prose prose-sm max-w-none">
            {template.full_text.split('\n\n').map((section, i) => (
              <div key={i} className="mb-4 p-4 bg-[#f4f2ec] rounded-xl">
                <p className="text-xs sm:text-sm text-[#3d4450] whitespace-pre-wrap">{section}</p>
              </div>
            ))}
          </div>
        </div>
        
        <div className="flex items-center justify-between p-4 sm:p-6 border-t border-[#e2ded2] bg-[#f4f2ec]">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-[#3d4450] font-medium rounded-xl hover:bg-[#f4f2ec] transition-colors min-h-[44px]"
          >
            Close Preview
          </button>
          <button
            className="px-5 py-2.5 bg-[#c8102e] text-white font-medium rounded-xl hover:bg-[#a30d26] transition-colors min-h-[44px] flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Use Template
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export function TemplateManager({ onTemplateSelect, onTemplateCreate }: TemplateManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'popularity' | 'complexity'>('popularity');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [previewTemplate, setPreviewTemplate] = useState<ContractTemplate | null>(null);

  const categories = ['all', 'nda', 'dpa', 'msa', 'sla', 'employment', 'lease', 'service', 'licensing'];

  const filteredTemplates = contractTemplates.filter((template: ContractTemplate) => {
    if (searchQuery && !template.name.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !template.description.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (filterCategory !== 'all' && template.category !== filterCategory) return false;
    return true;
  }).sort((a: ContractTemplate, b: ContractTemplate) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'popularity') return b.popularity - a.popularity;
    return 0;
  });

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8a919d]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-12 pr-4 py-3 bg-white border border-[#e2ded2] rounded-xl text-sm focus:outline-none focus:border-[#c8102e] min-h-[48px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-3 rounded-xl min-w-[48px] min-h-[48px] flex items-center justify-center ${viewMode === 'grid' ? 'bg-[#c8102e] text-white' : 'bg-white border border-[#e2ded2] text-[#5c6470]'}`}
            >
              <Grid className="w-5 h-5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-3 rounded-xl min-w-[48px] min-h-[48px] flex items-center justify-center ${viewMode === 'list' ? 'bg-[#c8102e] text-white' : 'bg-white border border-[#e2ded2] text-[#5c6470]'}`}
            >
              <List className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-2">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 bg-white border border-[#e2ded2] rounded-lg text-sm focus:outline-none focus:border-[#c8102e] min-h-[40px]"
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat === 'all' ? 'All Categories' : cat.toUpperCase()}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-white border border-[#e2ded2] rounded-lg text-sm focus:outline-none focus:border-[#c8102e] min-h-[40px]"
          >
            <option value="popularity">Popularity</option>
            <option value="name">Name</option>
            <option value="complexity">Complexity</option>
          </select>
        </div>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {filteredTemplates.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            onClick={() => onTemplateSelect?.(template)}
            onPreview={() => setPreviewTemplate(template)}
          />
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-12 sm:py-16 bg-[#f4f2ec] rounded-2xl">
          <Search className="w-12 h-12 text-[#d8d3c6] mx-auto mb-4" />
          <p className="text-[#5c6470]">No templates found</p>
        </div>
      )}

      {previewTemplate && (
        <TemplatePreviewModal template={previewTemplate} onClose={() => setPreviewTemplate(null)} />
      )}
    </div>
  );
}