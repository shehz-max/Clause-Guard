"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Zap, Bell, Clock, AlertTriangle, Check, X, Plus, Settings,
  Play, Pause, Trash2, Edit, Copy, MoreHorizontal, ChevronRight,
  ChevronDown, ToggleLeft, ToggleRight, Filter, Search, Calendar,
  Mail, MessageSquare, ShieldAlert, TrendingUp, Activity, BellRing,
  Clock3, AlertCircle, CheckCircle, XCircle, ArrowRight, Send
} from "lucide-react";

interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  created_at: string;
  last_triggered?: string;
  trigger_count: number;
}

interface WorkflowCondition {
  field: 'risk_score' | 'risk_level' | 'contract_type' | 'vendor_name' | 'renewal_date' | 'clause_type';
  operator: 'gt' | 'lt' | 'eq' | 'contains' | 'before' | 'after';
  value: string | number;
}

interface WorkflowAction {
  type: 'email' | 'slack' | 'dashboard' | 'webhook' | 'escalate';
  config: Record<string, any>;
}

interface WorkflowHistoryItem {
  id: string;
  rule_id: string;
  rule_name: string;
  triggered_at: string;
  contract_id?: string;
  contract_name?: string;
  result: 'success' | 'failed';
  details?: string;
}

interface AutomatedWorkflowsPanelProps {
  currentUserId?: string;
  onTriggerWorkflow?: (ruleId: string, contractId?: string) => void;
}

const presetRules: WorkflowRule[] = [
  {
    id: 'preset-1',
    name: 'High Risk Alert',
    description: 'Alert when a contract has high risk score (above 60)',
    enabled: true,
    conditions: [
      { field: 'risk_score', operator: 'gt', value: 60 }
    ],
    actions: [
      { type: 'email', config: { to: 'legal@company.com', subject: 'High Risk Contract Detected' } },
      { type: 'dashboard', config: { message: 'New high-risk contract requires review' } }
    ],
    created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
    last_triggered: new Date(Date.now() - 86400000).toISOString(),
    trigger_count: 12
  },
  {
    id: 'preset-2',
    name: 'Renewal Reminder',
    description: 'Notify 30 days before auto-renewal',
    enabled: true,
    conditions: [
      { field: 'renewal_date', operator: 'before', value: '30d' }
    ],
    actions: [
      { type: 'email', config: { to: 'procurement@company.com', subject: 'Contract Renewal Approaching' } },
      { type: 'dashboard', config: { message: 'Contract renewal in 30 days' } }
    ],
    created_at: new Date(Date.now() - 20 * 86400000).toISOString(),
    last_triggered: new Date(Date.now() - 2 * 86400000).toISOString(),
    trigger_count: 8
  },
  {
    id: 'preset-3',
    name: 'Unlimited Liability Alert',
    description: 'Escalate contracts with unlimited liability clauses',
    enabled: true,
    conditions: [
      { field: 'clause_type', operator: 'contains', value: 'unlimited liability' }
    ],
    actions: [
      { type: 'email', config: { to: 'legal@company.com', subject: 'Unlimited Liability Clause Detected' } },
      { type: 'escalate', config: { to: 'general-counsel@company.com', priority: 'high' } }
    ],
    created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
    trigger_count: 5
  },
  {
    id: 'preset-4',
    name: 'Weekly Summary',
    description: 'Send weekly contract analysis summary to team',
    enabled: false,
    conditions: [
      { field: 'risk_score', operator: 'gt', value: 0 }
    ],
    actions: [
      { type: 'email', config: { to: 'team@company.com', subject: 'Weekly Contract Summary' } }
    ],
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
    trigger_count: 0
  }
];

function RuleCard({ rule, onToggle, onEdit, onDelete, onDuplicate }: {
  rule: WorkflowRule;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const getConditionLabel = (condition: WorkflowCondition) => {
    const labels = {
      risk_score: 'Risk Score',
      risk_level: 'Risk Level',
      contract_type: 'Contract Type',
      vendor_name: 'Vendor',
      renewal_date: 'Renewal Date',
      clause_type: 'Clause'
    };
    const operators = {
      gt: '>',
      lt: '<',
      eq: '=',
      contains: 'contains',
      before: 'before',
      after: 'after'
    };
    return `${labels[condition.field]} ${operators[condition.operator]} ${condition.value}`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white rounded-2xl border-2 overflow-hidden ${
        rule.enabled ? 'border-emerald-200' : 'border-slate-200 opacity-75'
      }`}
    >
      <div className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <button
              onClick={onToggle}
              className={`mt-1 ${rule.enabled ? 'text-emerald-500' : 'text-slate-300'}`}
            >
              {rule.enabled ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
            <div>
              <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                {rule.name}
                {!rule.enabled && (
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">Paused</span>
                )}
              </h4>
              <p className="text-sm text-slate-500 mt-1">{rule.description}</p>
              
              {/* Stats */}
              <div className="flex items-center gap-4 mt-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3" />
                  {rule.trigger_count} triggers
                </span>
                {rule.last_triggered && (
                  <span className="flex items-center gap-1">
                    <Clock3 className="w-3 h-3" />
                    Last: {new Date(rule.last_triggered).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              
              {showMenu && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-slate-200 py-2 w-48 z-50">
                  <button
                    onClick={() => { onEdit(); setShowMenu(false); }}
                    className="w-full px-4 py-2 text-left text-sm text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Edit Rule
                  </button>
                  <button
                    onClick={() => { onDuplicate(); setShowMenu(false); }}
                    className="w-full px-4 py-2 text-left text-sm text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    Duplicate
                  </button>
                  <button
                    onClick={() => { onDelete(); setShowMenu(false); }}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Conditions & Actions Summary */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-3 text-xs text-emerald-600 font-medium flex items-center gap-1"
        >
          {rule.conditions.length} condition{rule.conditions.length > 1 ? 's' : ''} • {rule.actions.length} action{rule.actions.length > 1 ? 's' : ''}
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {/* Expanded Details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-slate-100 p-5 bg-slate-50"
          >
            <div className="grid grid-cols-2 gap-6">
              {/* Conditions */}
              <div>
                <h5 className="text-xs font-semibold text-slate-500 uppercase mb-3">When...</h5>
                <div className="space-y-2">
                  {rule.conditions.map((condition, i) => (
                    <div key={i} className="p-3 bg-white rounded-lg border border-slate-200 text-sm">
                      <code className="text-emerald-600 font-medium">
                        {getConditionLabel(condition)}
                      </code>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Actions */}
              <div>
                <h5 className="text-xs font-semibold text-slate-500 uppercase mb-3">Then...</h5>
                <div className="space-y-2">
                  {rule.actions.map((action, i) => (
                    <div key={i} className="p-3 bg-white rounded-lg border border-slate-200 text-sm flex items-center gap-2">
                      {action.type === 'email' && <Mail className="w-4 h-4 text-blue-500" />}
                      {action.type === 'slack' && <MessageSquare className="w-4 h-4 text-purple-500" />}
                      {action.type === 'dashboard' && <Bell className="w-4 h-4 text-amber-500" />}
                      {action.type === 'escalate' && <ArrowRight className="w-4 h-4 text-red-500" />}
                      <span className="text-slate-700 capitalize">{action.type}</span>
                      {action.config.to && (
                        <span className="text-slate-500 ml-auto">{action.config.to}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RuleBuilder({ onSave, onCancel }: {
  onSave: (rule: Partial<WorkflowRule>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [conditionField, setConditionField] = useState('risk_score');
  const [conditionOperator, setConditionOperator] = useState('gt');
  const [conditionValue, setConditionValue] = useState('');
  const [actionType, setActionType] = useState('email');
  const [actionRecipient, setActionRecipient] = useState('');

  const handleSave = () => {
    onSave({
      id: `rule-${Date.now()}`,
      name,
      description,
      enabled: true,
      conditions: [{
        field: conditionField as any,
        operator: conditionOperator as any,
        value: conditionValue
      }],
      actions: [{
        type: actionType as any,
        config: { to: actionRecipient }
      }],
      created_at: new Date().toISOString(),
      trigger_count: 0
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="text-lg font-bold text-slate-900 mb-6">Create New Workflow</h3>
      
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Rule Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., High Risk Alert"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does this rule do?"
            rows={2}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 resize-none"
          />
        </div>
        
        <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
          <h4 className="text-sm font-semibold text-emerald-700 mb-3">WHEN...</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={conditionField}
              onChange={(e) => setConditionField(e.target.value)}
              className="px-3 py-2.5 bg-white border border-emerald-200 rounded-lg text-sm min-h-[44px]"
            >
              <option value="risk_score">Risk Score</option>
              <option value="risk_level">Risk Level</option>
              <option value="clause_type">Clause Type</option>
              <option value="renewal_date">Renewal Date</option>
            </select>
            <select
              value={conditionOperator}
              onChange={(e) => setConditionOperator(e.target.value)}
              className="px-3 py-2.5 bg-white border border-emerald-200 rounded-lg text-sm min-h-[44px]"
            >
              <option value="gt">is greater than</option>
              <option value="lt">is less than</option>
              <option value="eq">equals</option>
              <option value="contains">contains</option>
            </select>
            <input
              type="text"
              value={conditionValue}
              onChange={(e) => setConditionValue(e.target.value)}
              placeholder="Value"
              className="px-3 py-2.5 bg-white border border-emerald-200 rounded-lg text-sm min-h-[44px]"
            />
          </div>
        </div>
        
        <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
          <h4 className="text-sm font-semibold text-blue-700 mb-3">THEN...</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value)}
              className="px-3 py-2.5 bg-white border border-blue-200 rounded-lg text-sm min-h-[44px]"
            >
              <option value="email">Send Email</option>
              <option value="slack">Slack Message</option>
              <option value="dashboard">Dashboard Alert</option>
              <option value="escalate">Escalate</option>
            </select>
            <input
              type="text"
              value={actionRecipient}
              onChange={(e) => setActionRecipient(e.target.value)}
              placeholder={actionType === 'email' ? 'email@company.com' : 'Recipient'}
              className="px-3 py-2.5 bg-white border border-blue-200 rounded-lg text-sm min-h-[44px]"
            />
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name || !conditionValue}
            className="flex-1 py-3 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            Create Rule
          </button>
        </div>
      </div>
    </div>
  );
}

export function AutomatedWorkflowsPanel({ currentUserId = 'user-1', onTriggerWorkflow }: AutomatedWorkflowsPanelProps) {
  const [rules, setRules] = useState<WorkflowRule[]>(presetRules);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterEnabled, setFilterEnabled] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [showBuilder, setShowBuilder] = useState(false);
  const [history, setHistory] = useState<WorkflowHistoryItem[]>([
    {
      id: 'h1',
      rule_id: 'preset-1',
      rule_name: 'High Risk Alert',
      triggered_at: new Date(Date.now() - 86400000).toISOString(),
      contract_name: 'VendorContract_Final.pdf',
      result: 'success',
      details: 'Email sent to legal@company.com'
    },
    {
      id: 'h2',
      rule_id: 'preset-2',
      rule_name: 'Renewal Reminder',
      triggered_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      contract_name: 'CloudServices_MSA.pdf',
      result: 'success',
      details: 'Email sent to procurement@company.com'
    },
    {
      id: 'h3',
      rule_id: 'preset-3',
      rule_name: 'Unlimited Liability Alert',
      triggered_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      result: 'failed',
      details: 'Email delivery failed - invalid recipient'
    }
  ]);

  const filteredRules = rules.filter(rule => {
    if (filterEnabled === 'enabled' && !rule.enabled) return false;
    if (filterEnabled === 'disabled' && rule.enabled) return false;
    if (searchQuery) {
      return rule.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
             rule.description.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const handleToggle = (ruleId: string) => {
    setRules(rules.map(r => 
      r.id === ruleId ? { ...r, enabled: !r.enabled } : r
    ));
  };

  const handleDelete = (ruleId: string) => {
    setRules(rules.filter(r => r.id !== ruleId));
  };

  const handleDuplicate = (rule: WorkflowRule) => {
    const newRule = {
      ...rule,
      id: `rule-${Date.now()}`,
      name: `${rule.name} (Copy)`,
      created_at: new Date().toISOString(),
      trigger_count: 0,
      last_triggered: undefined
    };
    setRules([...rules, newRule]);
  };

  const handleSaveNew = (rule: Partial<WorkflowRule>) => {
    setRules([...rules, rule as WorkflowRule]);
    setShowBuilder(false);
  };

  const stats = {
    total: rules.length,
    active: rules.filter(r => r.enabled).length,
    totalTriggers: rules.reduce((sum, r) => sum + r.trigger_count, 0),
    failedToday: history.filter(h => h.result === 'failed').length
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Zap className="w-6 sm:w-7 h-6 sm:h-7 text-amber-400" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">Automated Workflows</h2>
              <p className="text-slate-300 text-xs sm:text-sm">Set up rules to automate contract alerts and actions</p>
            </div>
          </div>
          
          <button
            onClick={() => setShowBuilder(true)}
            className="px-4 sm:px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl transition-colors flex items-center gap-2 min-h-[48px] w-fit"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xs:inline">Create Rule</span>
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold">{stats.total}</div>
            <div className="text-xs sm:text-sm text-slate-400">Total Rules</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold text-emerald-400">{stats.active}</div>
            <div className="text-xs sm:text-sm text-slate-400">Active</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold text-blue-400">{stats.totalTriggers}</div>
            <div className="text-xs sm:text-sm text-slate-400">Total Triggers</div>
          </div>
          <div className="p-2 sm:p-3 md:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-lg sm:text-2xl font-bold text-red-400">{stats.failedToday}</div>
            <div className="text-xs sm:text-sm text-slate-400">Failed Today</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search rules..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 min-h-[48px]"
          />
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          {(['all', 'enabled', 'disabled'] as const).map(filter => (
            <button
              key={filter}
              onClick={() => setFilterEnabled(filter)}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all capitalize min-h-[40px] ${
                filterEnabled === filter
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Rule Builder */}
      {showBuilder && (
        <RuleBuilder
          onSave={handleSaveNew}
          onCancel={() => setShowBuilder(false)}
        />
      )}

      {/* Rules List */}
      <div className="space-y-4">
        {filteredRules.map(rule => (
          <RuleCard
            key={rule.id}
            rule={rule}
            onToggle={() => handleToggle(rule.id)}
            onEdit={() => console.log('Edit:', rule.id)}
            onDelete={() => handleDelete(rule.id)}
            onDuplicate={() => handleDuplicate(rule)}
          />
        ))}
        
        {filteredRules.length === 0 && (
          <div className="text-center py-16 bg-slate-50 rounded-2xl">
            <Zap className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">No rules found. Create one to get started!</p>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-600" />
          Recent Activity
        </h3>
        
        <div className="space-y-3">
          {history.map(item => (
            <div key={item.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  item.result === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                }`}>
                  {item.result === 'success' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.rule_name}</p>
                  <p className="text-xs text-slate-500">
                    {item.contract_name && `${item.contract_name} • `}
                    {new Date(item.triggered_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <span className={`text-xs px-2 py-1 rounded ${
                item.result === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
              }`}>
                {item.result}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}