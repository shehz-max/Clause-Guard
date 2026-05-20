"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { 
  Globe, Languages, ArrowRight, Check, Copy, Download, FileText,
  AlertTriangle, Info, ChevronDown, Search, RefreshCw, Loader2
} from "lucide-react";

interface TranslationResult {
  original: string;
  translated: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence: number;
  detectedLanguage?: string;
}

const supportedLanguages = [
  { code: 'en', name: 'English', flag: '🇺🇸', native: 'English' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', native: 'Español' },
  { code: 'fr', name: 'French', flag: '🇫🇷', native: 'Français' },
  { code: 'de', name: 'German', flag: '🇩🇪', native: 'Deutsch' },
  { code: 'pt', name: 'Portuguese', flag: '🇧🇷', native: 'Português' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳', native: '中文' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵', native: '日本語' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷', native: '한국어' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦', native: 'العربية', rtl: true },
  { code: 'ru', name: 'Russian', flag: '🇷🇺', native: 'Русский' },
];

const legalTermsTranslations: Record<string, Record<string, string>> = {
  en: {
    'liability': 'liability',
    'indemnification': 'indemnification',
    'termination': 'termination',
    'confidentiality': 'confidentiality',
    'damages': 'damages',
  },
  es: {
    'liability': 'responsabilidad',
    'indemnification': 'indemnización',
    'termination': 'terminación',
    'confidentiality': 'confidencialidad',
    'damages': 'daños',
  },
  fr: {
    'liability': 'responsabilité',
    'indemnification': 'indemnisation',
    'termination': 'résiliation',
    'confidentiality': 'confidentialité',
    'damages': 'dommages',
  },
  de: {
    'liability': 'haftung',
    'indemnification': 'schadensersatz',
    'termination': 'kündigung',
    'confidentiality': 'vertraulichkeit',
    'damages': 'schäden',
  },
};

interface MultiLanguagePanelProps {
  content?: string;
  clauses?: any[];
  onTranslate?: (text: string, targetLang: string) => Promise<TranslationResult>;
}

function TranslationCard({ result, onCopy }: { result: TranslationResult; onCopy: () => void }) {
  const sourceLang = supportedLanguages.find(l => l.code === result.sourceLanguage);
  const targetLang = supportedLanguages.find(l => l.code === result.targetLanguage);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-600">{sourceLang?.flag} {sourceLang?.name}</span>
          <ArrowRight className="w-4 h-4 text-slate-400" />
          <span className="text-sm font-medium text-emerald-600">{targetLang?.flag} {targetLang?.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-1 rounded ${
            result.confidence >= 90 ? 'bg-emerald-100 text-emerald-600' :
            result.confidence >= 70 ? 'bg-amber-100 text-amber-600' :
            'bg-red-100 text-red-600'
          }`}>
            {result.confidence}% confidence
          </span>
          <button
            onClick={onCopy}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        <div>
          <p className="text-xs text-slate-500 mb-1 font-medium">Original ({sourceLang?.native})</p>
          <p className="text-sm text-slate-700 leading-relaxed">{result.original}</p>
        </div>
        <div className="border-t border-slate-100 pt-4">
          <p className="text-xs text-emerald-600 mb-1 font-medium">Translated ({targetLang?.native})</p>
          <p className="text-sm text-slate-800 leading-relaxed font-medium">{result.translated}</p>
        </div>
      </div>
    </motion.div>
  );
}

export function MultiLanguagePanel({ content = '', onTranslate }: MultiLanguagePanelProps) {
  const [sourceLanguage, setSourceLanguage] = useState('en');
  const [targetLanguage, setTargetLanguage] = useState('es');
  const [searchQuery, setSearchQuery] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translations, setTranslations] = useState<TranslationResult[]>([]);

  const filteredLanguages = useMemo(() => {
    if (!searchQuery) return supportedLanguages;
    return supportedLanguages.filter(l => 
      l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.native.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const handleTranslate = async () => {
    if (!content.trim()) return;
    
    setIsTranslating(true);
    
    // Simulate translation (in real app, this would call an API)
    setTimeout(() => {
      const mockTranslations: Record<string, string> = {
        es: 'Este contrato establece los términos y condiciones...',
        fr: 'Ce contrat établit les termes et conditions...',
        de: 'Dieser Vertrag legt die Bedingungen fest...',
        pt: 'Este contrato estabelece os termos e condições...',
        zh: '本合同规定了条款和条件...',
        ja: 'この契約は利用規約を定めています...',
        ko: '이 계약은 이용약관을 규정합니다...',
        ar: 'يحدد هذا العقد الشروط والأحكام...',
        ru: 'Этот контракт устанавливает условия...',
      };

      const result: TranslationResult = {
        original: content,
        translated: mockTranslations[targetLanguage] || 'Translation in progress...',
        sourceLanguage,
        targetLanguage,
        confidence: 85 + Math.random() * 10,
        detectedLanguage: sourceLanguage,
      };

      setTranslations([result, ...translations]);
      setIsTranslating(false);
    }, 1500);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4 sm:mb-6">
          <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center shrink-0">
            <Globe className="w-6 sm:w-7 h-6 sm:h-7 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">Multi-Language Support</h2>
            <p className="text-slate-300 text-xs sm:text-sm">Translate contracts to and from multiple languages</p>
          </div>
        </div>

        {/* Language Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Source Language</label>
            <div className="relative">
              <select
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value)}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:border-emerald-400 appearance-none"
              >
                {supportedLanguages.map(lang => (
                  <option key={lang.code} value={lang.code} className="text-slate-900">
                    {lang.flag} {lang.name} ({lang.native})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>
          
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Target Language</label>
            <div className="relative">
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:border-emerald-400 appearance-none"
              >
                {supportedLanguages.map(lang => (
                  <option key={lang.code} value={lang.code} className="text-slate-900">
                    {lang.flag} {lang.name} ({lang.native})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Translate Button */}
        <button
          onClick={handleTranslate}
          disabled={isTranslating || !content.trim()}
          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isTranslating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Translating...
            </>
          ) : (
            <>
              <Languages className="w-5 h-5" />
              Translate Contract
            </>
          )}
        </button>
      </div>

      {/* Supported Languages Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Languages className="w-5 h-5 text-emerald-600" />
          Supported Languages
        </h3>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {supportedLanguages.map(lang => (
            <motion.div
              key={lang.code}
              whileHover={{ scale: 1.02 }}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                targetLanguage === lang.code
                  ? 'border-emerald-400 bg-emerald-50'
                  : 'border-slate-200 hover:border-emerald-200'
              }`}
              onClick={() => setTargetLanguage(lang.code)}
            >
              <div className="text-2xl mb-2">{lang.flag}</div>
              <div className="font-medium text-slate-900 text-sm">{lang.name}</div>
              <div className="text-xs text-slate-500">{lang.native}</div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Translation History */}
      {translations.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-900 mb-4">Translation History</h3>
          <div className="space-y-4">
            {translations.map((result, i) => (
              <TranslationCard
                key={i}
                result={result}
                onCopy={() => handleCopy(result.translated)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Legal Terms Reference */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl border border-blue-100 p-6">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Key Legal Terms by Language
        </h3>
        
        <div className="grid grid-cols-2 gap-4">
          {['English', 'Spanish', 'French', 'German'].map(lang => (
            <div key={lang} className="p-4 bg-white rounded-xl border border-blue-100">
              <h4 className="font-semibold text-slate-900 mb-3">{lang}</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Liability:</span>
                  <span className="font-medium text-slate-800">
                    {lang === 'English' && 'liability'}
                    {lang === 'Spanish' && 'responsabilidad'}
                    {lang === 'French' && 'responsabilité'}
                    {lang === 'German' && 'haftung'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Termination:</span>
                  <span className="font-medium text-slate-800">
                    {lang === 'English' && 'termination'}
                    {lang === 'Spanish' && 'terminación'}
                    {lang === 'French' && 'résiliation'}
                    {lang === 'German' && 'kündigung'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Damages:</span>
                  <span className="font-medium text-slate-800">
                    {lang === 'English' && 'damages'}
                    {lang === 'Spanish' && 'daños'}
                    {lang === 'French' && 'dommages'}
                    {lang === 'German' && 'schäden'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}