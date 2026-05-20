"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/server";
import { Settings, Database, Shield, Zap, RefreshCw, Key, Copy, Check, Globe, Palette, Eye, EyeOff, Plus, Trash2, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";

export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'general' | 'api' | 'white-label'>('general');
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [whiteLabelConfig, setWhiteLabelConfig] = useState({
    companyName: 'ClauseGuard',
    logoUrl: '',
    primaryColor: '#0d9488',
    favicon: ''
  });

  const copyApiKey = () => {
    if (apiKey) {
      navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const generateApiKey = () => {
    const key = 'sk_cg_' + Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0')).join('');
    setApiKey(key);
  };

  const tabs: { id: 'general' | 'api' | 'white-label'; label: string; icon: any }[] = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'api', label: 'API Access', icon: Key },
    { id: 'white-label', label: 'White-label', icon: Palette },
  ];

  return (
    <div className="min-h-screen pb-12">
      <div className="max-w-6xl mx-auto px-2 sm:px-0">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Settings</h1>
          <p className="text-slate-500 mt-2">Manage your system configuration</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
          <div className="lg:w-64 lg:shrink-0">
            <nav className="bg-white rounded-xl border border-slate-200 p-2 lg:p-3 space-y-1">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-left text-sm transition-colors min-h-[44px] ${
                    activeTab === tab.id 
                      ? 'bg-slate-800 text-white' 
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <tab.icon className="w-4 h-4 shrink-0" />
                  <span className="hidden xs:inline">{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex-1">
            {activeTab === 'general' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 sm:space-y-6">
                <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">System Status</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-xl text-center">
                      <Database className="w-5 sm:w-6 h-5 sm:h-6 text-emerald-600 mx-auto mb-2" />
                      <div className="text-xl sm:text-2xl font-bold text-slate-900">1,247</div>
                      <div className="text-xs sm:text-sm text-slate-500">KB Entries</div>
                    </div>
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-xl text-center">
                      <Shield className="w-5 sm:w-6 h-5 sm:h-6 text-blue-600 mx-auto mb-2" />
                      <div className="text-xl sm:text-2xl font-bold text-slate-900">89</div>
                      <div className="text-xs sm:text-sm text-slate-500">Documents</div>
                    </div>
                    <div className="p-3 sm:p-4 bg-slate-50 rounded-xl text-center">
                      <Zap className="w-5 sm:w-6 h-5 sm:h-6 text-amber-600 mx-auto mb-2" />
                      <div className="text-xl sm:text-2xl font-bold text-slate-900">156</div>
                      <div className="text-xs sm:text-sm text-slate-500">Analyses</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">Knowledge Base Sync</h3>
                  <p className="text-slate-500 text-sm mb-4">Sync the legal knowledge base with industry standards and best practices.</p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mb-4">
                    <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /> Database Connected</span>
                    <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500" /> AI Ready</span>
                  </div>
                  <form action="/api/knowledge-base/status" method="POST">
                    <button 
                      type="submit"
                      className="bg-teal-600 hover:bg-teal-700 text-white font-medium px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl flex items-center gap-2 transition-colors min-h-[44px]"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Sync Knowledge Base
                    </button>
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === 'api' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 sm:space-y-6">
                <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200">
                  <div className="flex items-start justify-between mb-4 sm:mb-6">
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900">API Access</h3>
                      <p className="text-slate-500 text-xs sm:text-sm mt-1">Manage API keys for programmatic access</p>
                    </div>
                    <Key className="w-6 sm:w-8 h-6 sm:h-8 text-slate-300 shrink-0" />
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 sm:p-6 border border-slate-200 mb-4 sm:mb-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 sm:w-10 h-8 sm:h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                          <Key className="w-4 sm:w-5 h-4 sm:h-5 text-emerald-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900 text-sm sm:text-base">Production API Key</h4>
                          <p className="text-xs text-slate-500">Full access to all endpoints</p>
                        </div>
                      </div>
                      <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-medium rounded">Active</span>
                    </div>

                    {!apiKey ? (
                      <button
                        onClick={generateApiKey}
                        className="w-full py-3 bg-teal-600 text-white font-medium rounded-xl hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 min-h-[48px]"
                      >
                        <Plus className="w-4 h-4" />
                        Generate API Key
                      </button>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <div className="flex-1 bg-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg border border-slate-200 font-mono text-xs sm:text-sm flex items-center gap-2 overflow-hidden">
                          <span className="truncate">{showKey ? apiKey : apiKey.slice(0, 20) + '...' + apiKey.slice(-8)}</span>
                          <button
                            onClick={() => setShowKey(!showKey)}
                            className="text-slate-400 hover:text-slate-600 shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center"
                          >
                            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <button
                          onClick={copyApiKey}
                          className="px-4 py-2.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors min-h-[44px] flex items-center justify-center"
                        >
                          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-medium text-slate-900 mb-3 text-sm sm:text-base">API Endpoints</h4>
                    <div className="space-y-2">
                      {[
                        { method: 'GET', path: '/api/v1/documents', desc: 'List documents' },
                        { method: 'GET', path: '/api/v1/documents?id={id}', desc: 'Get document' },
                        { method: 'POST', path: '/api/v1/documents', desc: 'Upload document' },
                        { method: 'DELETE', path: '/api/v1/documents?id={id}', desc: 'Delete document' },
                        { method: 'GET', path: '/api/templates', desc: 'List templates' },
                        { method: 'GET', path: '/api/precedents', desc: 'Search precedents' },
                      ].map((endpoint, i) => (
                        <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 bg-slate-50 rounded-lg">
                          <span className={`px-2 py-0.5 text-xs font-bold rounded shrink-0 ${
                            endpoint.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                            endpoint.method === 'POST' ? 'bg-emerald-100 text-emerald-700' :
                            'bg-red-100 text-red-700'
                          }`}>{endpoint.method}</span>
                          <code className="flex-1 text-xs sm:text-sm font-mono text-slate-600 break-all">{endpoint.path}</code>
                          <span className="text-xs text-slate-400 shrink-0">{endpoint.desc}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'white-label' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 sm:space-y-6">
                <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200">
                  <div className="flex items-center gap-3 mb-4 sm:mb-6">
                    <div className="w-8 sm:w-10 h-8 sm:h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                      <Palette className="w-4 sm:w-5 h-4 sm:h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900">White-label Branding</h3>
                      <p className="text-slate-500 text-xs sm:text-sm">Customize the appearance</p>
                    </div>
                  </div>

                  <div className="space-y-4 sm:space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Company Name</label>
                      <input
                        type="text"
                        value={whiteLabelConfig.companyName}
                        onChange={(e) => setWhiteLabelConfig({ ...whiteLabelConfig, companyName: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 min-h-[48px]"
                        placeholder="Your Company Name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Logo URL</label>
                      <input
                        type="url"
                        value={whiteLabelConfig.logoUrl}
                        onChange={(e) => setWhiteLabelConfig({ ...whiteLabelConfig, logoUrl: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 min-h-[48px]"
                        placeholder="https://example.com/logo.png"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Primary Color</label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={whiteLabelConfig.primaryColor}
                          onChange={(e) => setWhiteLabelConfig({ ...whiteLabelConfig, primaryColor: e.target.value })}
                          className="w-12 h-12 rounded-xl border border-slate-200 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={whiteLabelConfig.primaryColor}
                          onChange={(e) => setWhiteLabelConfig({ ...whiteLabelConfig, primaryColor: e.target.value })}
                          className="flex-1 px-4 py-3 border border-slate-200 rounded-xl font-mono text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Favicon URL</label>
                      <input
                        type="url"
                        value={whiteLabelConfig.favicon}
                        onChange={(e) => setWhiteLabelConfig({ ...whiteLabelConfig, favicon: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 min-h-[48px]"
                        placeholder="https://example.com/favicon.ico"
                      />
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500">
                      <Globe className="w-4 h-4" />
                      Enterprise feature
                    </div>
                    <button className="px-4 sm:px-5 py-2.5 bg-teal-600 text-white font-medium rounded-xl hover:bg-teal-700 transition-colors min-h-[44px] w-full sm:w-auto">
                      Save Changes
                    </button>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-xl p-4 sm:p-6 text-white">
                  <h4 className="font-semibold mb-2">Want to go further?</h4>
                  <p className="text-slate-300 text-xs sm:text-sm mb-4">Enterprise white-label includes custom domains, removing all ClauseGuard branding, and dedicated support.</p>
                  <button className="px-4 py-2 bg-white text-slate-800 font-medium rounded-xl hover:bg-slate-100 transition-colors text-sm min-h-[44px]">
                    Contact Sales
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}