"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  FileText, Search, Plus, Edit, Trash2, Download, Copy, Check, 
  ChevronRight, ChevronDown, Filter, SortAsc, SortDesc, Clock,
  Users, Building, Globe, Star, Calendar, Tag, X, ExternalLink,
  Sparkles, Eye, EyeOff, ArrowRight, Save, RefreshCw, AlertCircle
} from "lucide-react";
import { 
  contractTemplates, 
  ContractTemplate, 
  TemplateVariable,
  getMissingVariables,
  fillTemplate,
  searchTemplates,
  getTemplatesByCategory
} from "@/lib/contract-templates";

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
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-emerald-300 hover:shadow-lg transition-all cursor-pointer group"
      onClick={onClick}
    >
      {/* Header */}
      <div className="p-5 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              template.category === 'nda' ? 'bg-purple-100 text-purple-600' :
              template.category === 'dpa' ? 'bg-blue-100 text-blue-600' :
              template.category === 'msa' ? 'bg-emerald-100 text-emerald-600' :
              template.category === 'licensing' ? 'bg-amber-100 text-amber-600' :
              template.category === 'employment' ? 'bg-rose-100 text-rose-600' :
              'bg-slate-100 text-slate-600'
            }`}>
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">{template.name}</h3>
              <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                {categoryLabels[template.category] || template.category}
              </span>
            </div>
          </div>
          
          {/* Popularity */}
          <div className="flex items-center gap-1 text-xs text-amber-500">
            <Star className="w-4 h-4 fill-amber-500" />
            <span className="font-medium">{template.popularity}%</span>
          </div>
        </div>
        
        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">{template.description}</p>
      </div>
      
      {/* Stats */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {template.estimated_time}
          </span>
          <span className="flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            {template.variables.length} fields
          </span>
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
            template.complexity === 'simple' ? 'bg-emerald-100 text-emerald-600' :
            template.complexity === 'medium' ? 'bg-amber-100 text-amber-600' :
            'bg-red-100 text-red-600'
          }`}>
            {template.complexity}
          </span>
        </div>
        
        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPreview();
            }}
            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
            title="Preview"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      {/* Tags */}
      <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap gap-1.5">
        {template.tags.slice(0, 3).map((tag, i) => (
          <span key={i} className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded">
            #{tag}
          </span>
        ))}
      </div>
    </motion.div>
  );
}

function TemplateCustomizer({ template, onClose }: { 
  template: ContractTemplate; 
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  
  const missingVars = getMissingVariables(template, values);
  const filledText = fillTemplate(template, values);
  
  const handleFill = (name: string, value: string) => {
    setValues(prev => ({ ...prev, [name]: value }));
  };
  
  const handleCopy = () => {
    navigator.clipboard.writeText(filledText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  const handleExport = () => {
    const blob = new Blob([filledText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.name.replace(/\s+/g, '_')}.txt`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                <FileText className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{template.name}</h2>
                <p className="text-sm text-slate-500">{template.description}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPreview(!showPreview)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
                  showPreview ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showPreview ? 'Hide Preview' : 'Show Preview'}
              </button>
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 overflow-hidden flex">
          {/* Form */}
          <div className={`w-full overflow-y-auto p-6 ${showPreview ? 'w-1/2' : 'w-full'}`}>
            <div className="space-y-6">
              {template.sections.map((section) => (
                <div key={section.id} className="bg-slate-50 rounded-xl p-5">
                  <h3 className="font-semibold text-slate-900 mb-4">{section.title}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {section.variables.map((varName) => {
                      const variable = template.variables.find(v => v.name === varName);
                      if (!variable) return null;
                      
                      return (
                        <div key={variable.name}>
                          <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            {variable.label}
                            {variable.required && <span className="text-red-500 ml-1">*</span>}
                          </label>
                          
                          {variable.type === 'select' ? (
                            <select
                              value={values[variable.name] || ''}
                              onChange={(e) => handleFill(variable.name, e.target.value)}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                            >
                              <option value="">Select...</option>
                              {variable.options?.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : variable.type === 'textarea' ? (
                            <textarea
                              value={values[variable.name] || ''}
                              onChange={(e) => handleFill(variable.name, e.target.value)}
                              placeholder={variable.placeholder}
                              rows={3}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 resize-none"
                            />
                          ) : variable.type === 'date' ? (
                            <input
                              type="date"
                              value={values[variable.name] || ''}
                              onChange={(e) => handleFill(variable.name, e.target.value)}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                            />
                          ) : (
                            <input
                              type="text"
                              value={values[variable.name] || ''}
                              onChange={(e) => handleFill(variable.name, e.target.value)}
                              placeholder={variable.placeholder}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                            />
                          )}
                          
                          {variable.description && (
                            <p className="text-xs text-slate-500 mt-1">{variable.description}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          {/* Preview */}
          {showPreview && (
            <div className="w-1/2 border-l border-slate-200 overflow-y-auto bg-slate-50">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900">Preview</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopy}
                      className="px-3 py-1.5 bg-slate-100 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-200 transition-colors flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      onClick={handleExport}
                      className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Export
                    </button>
                  </div>
                </div>
                <div className="bg-white rounded-xl p-6 border border-slate-200">
                  <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed">
                    {filledText}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="p-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-sm">
            {missingVars.length > 0 ? (
              <span className="text-amber-600 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {missingVars.length} required fields remaining
              </span>
            ) : (
              <span className="text-emerald-600 flex items-center gap-2">
                <Check className="w-4 h-4" />
                All required fields filled
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleExport}
              disabled={missingVars.length > 0}
              className="px-6 py-2.5 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export Template
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function TemplatePreview({ template, onClose }: { template: ContractTemplate; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col"
      >
        <div className="p-6 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{template.name}</h2>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6">
          <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed bg-slate-50 p-4 rounded-xl">
            {template.full_text}
          </pre>
        </div>
      </motion.div>
    </div>
  );
}

export function TemplateManager({ onTemplateSelect, onTemplateCreate }: TemplateManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popularity' | 'name' | 'complexity'>('popularity');
  const [selectedTemplate, setSelectedTemplate] = useState<ContractTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<ContractTemplate | null>(null);

  const filteredTemplates = useMemo(() => {
    let templates = searchQuery 
      ? searchTemplates(searchQuery) 
      : filterCategory !== 'all' 
        ? getTemplatesByCategory(filterCategory)
        : contractTemplates;

    // Sort
    templates = [...templates].sort((a, b) => {
      if (sortBy === 'popularity') return b.popularity - a.popularity;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'complexity') {
        const order = { simple: 1, medium: 2, complex: 3 };
        return order[a.complexity] - order[b.complexity];
      }
      return 0;
    });

    return templates;
  }, [searchQuery, filterCategory, sortBy]);

  const categories = [
    { id: 'all', label: 'All Templates', count: contractTemplates.length },
    { id: 'nda', label: 'NDAs', count: contractTemplates.filter(t => t.category === 'nda').length },
    { id: 'dpa', label: 'Data Protection', count: contractTemplates.filter(t => t.category === 'dpa').length },
    { id: 'msa', label: 'Master Service', count: contractTemplates.filter(t => t.category === 'msa').length },
    { id: 'licensing', label: 'Licensing', count: contractTemplates.filter(t => t.category === 'licensing').length },
    { id: 'employment', label: 'Employment', count: contractTemplates.filter(t => t.category === 'employment').length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <FileText className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Contract Templates</h2>
              <p className="text-slate-300 text-sm">Generate, customize, and export professional contracts</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{contractTemplates.length}</div>
              <div className="text-xs text-slate-400">Templates</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-emerald-400">
                {contractTemplates.filter(t => t.complexity === 'simple').length}
              </div>
              <div className="text-xs text-slate-400">Quick Fill</div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates by name, category, or tags..."
            className="w-full pl-12 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setFilterCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                filterCategory === cat.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {cat.label} ({cat.count})
            </button>
          ))}
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm"
          >
            <option value="popularity">Popularity</option>
            <option value="name">Name</option>
            <option value="complexity">Complexity</option>
          </select>
        </div>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTemplates.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            onClick={() => setSelectedTemplate(template)}
            onPreview={() => setPreviewTemplate(template)}
          />
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-16 bg-slate-50 rounded-2xl">
          <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500">No templates match your search</p>
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {selectedTemplate && (
          <TemplateCustomizer
            template={selectedTemplate}
            onClose={() => setSelectedTemplate(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewTemplate && (
          <TemplatePreview
            template={previewTemplate}
            onClose={() => setPreviewTemplate(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}