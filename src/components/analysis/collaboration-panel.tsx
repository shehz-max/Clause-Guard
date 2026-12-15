"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  MessageSquare, Users, CheckCircle, XCircle, Clock, Send, 
  ChevronDown, ChevronRight, AtSign, Bell, Eye, Edit, Trash2,
  Copy, Check, AlertTriangle, ThumbsUp, ThumbsDown, Flag,
  MoreHorizontal, Filter, SortAsc, Search, UserPlus, Shield,
  ArrowRight, Calendar, MessageCircle, EyeOff, CheckSquare,
  Square, Clock3, AlertCircle, User, Building
} from "lucide-react";

interface Comment {
  id: string;
  document_id: string;
  chunk_id?: string;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  content: string;
  created_at: string;
  updated_at?: string;
  mentions: string[];
  replies?: Comment[];
  status: 'active' | 'resolved' | 'flagged';
  resolveable?: boolean;
  resolved_by?: string;
  resolved_at?: string;
}

interface ApprovalWorkflow {
  id: string;
  document_id: string;
  status: 'draft' | 'review' | 'approved' | 'rejected' | 'signed';
  current_step: number;
  steps: WorkflowStep[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface WorkflowStep {
  id: string;
  name: string;
  role: string;
  assignee_id: string;
  assignee_name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  due_date?: string;
  completed_at?: string;
  comments?: string;
}

interface Reviewer {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'reviewer' | 'viewer';
  avatar?: string;
  status: 'online' | 'offline' | 'away';
  last_seen?: string;
}

interface ActivityItem {
  id: string;
  type: 'comment' | 'mention' | 'approval' | 'status_change' | 'assignment';
  user_name: string;
  user_avatar?: string;
  content: string;
  timestamp: string;
  document_id?: string;
  chunk_id?: string;
}

interface CollaborationPanelProps {
  documentId: string;
  documentName?: string;
  currentUserId?: string;
  currentUserName?: string;
  chunks?: any[];
}

function CommentCard({ comment, onReply, onResolve, onFlag }: {
  comment: Comment;
  onReply: () => void;
  onResolve: () => void;
  onFlag: () => void;
}) {
  const [showReplies, setShowReplies] = useState(false);
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(false);
  
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white rounded-xl border-2 p-4 ${
        comment.status === 'resolved' ? 'border-emerald-200 bg-emerald-50/30' :
        comment.status === 'flagged' ? 'border-red-200 bg-red-50/30' :
        'border-slate-200 hover:border-slate-300'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-sm">
            {comment.user_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">{comment.user_name}</span>
              <span className="text-xs text-slate-400">{formatTime(comment.created_at)}</span>
            </div>
            {comment.chunk_id && (
              <span className="text-xs text-emerald-600">On clause section</span>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {comment.status === 'resolved' && (
            <span className="px-2 py-1 bg-emerald-100 text-emerald-600 text-xs font-medium rounded-lg flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              Resolved
            </span>
          )}
          {comment.status === 'flagged' && (
            <span className="px-2 py-1 bg-red-100 text-red-600 text-xs font-medium rounded-lg flex items-center gap-1">
              <Flag className="w-3 h-3" />
              Flagged
            </span>
          )}
          <button className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="text-sm text-slate-700 leading-relaxed mb-3">
        {/* Highlight mentions */}
        {comment.content.split(/(@\w+)/g).map((part, i) => 
          part.startsWith('@') ? (
            <span key={i} className="px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded font-medium">
              {part}
            </span>
          ) : part
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
        <button
          onClick={() => setLiked(!liked)}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
            liked ? 'bg-emerald-100 text-emerald-600' : 'text-slate-500 hover:bg-slate-100'
          }`}
        >
          <ThumbsUp className="w-4 h-4" />
          {liked ? 'Liked' : 'Like'}
        </button>
        
        <button
          onClick={onReply}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-500 hover:bg-slate-100 transition-colors min-h-[44px]"
        >
          <MessageCircle className="w-4 h-4" />
          Reply
        </button>
        
        <button
          onClick={() => {
            navigator.clipboard.writeText(comment.content);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-500 hover:bg-slate-100 transition-colors min-h-[44px]"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
        
        {comment.status !== 'resolved' && onResolve && (
          <button
            onClick={onResolve}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-emerald-600 hover:bg-emerald-50 transition-colors min-h-[44px]"
          >
            <CheckCircle className="w-4 h-4" />
            Resolve
          </button>
        )}
        
        <button
          onClick={onFlag}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-amber-600 hover:bg-amber-50 transition-colors ml-auto"
        >
          <Flag className="w-3.5 h-3.5" />
          Flag
        </button>
      </div>

      {/* Replies */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <button
            onClick={() => setShowReplies(!showReplies)}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-600"
          >
            {showReplies ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            {comment.replies.length} {comment.replies.length === 1 ? 'reply' : 'replies'}
          </button>
          
          <AnimatePresence>
            {showReplies && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-3 space-y-2 pl-4 border-l-2 border-emerald-200"
              >
                {comment.replies.map((reply, i) => (
                  <div key={i} className="p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-medium text-slate-900">{reply.user_name}</span>
                      <span className="text-xs text-slate-400">{formatTime(reply.created_at)}</span>
                    </div>
                    <p className="text-sm text-slate-600">{reply.content}</p>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

function ApprovalWorkflowView({ workflow, onStepComplete }: {
  workflow: ApprovalWorkflow;
  onStepComplete: (stepId: string) => void;
}) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-5 h-5 text-emerald-500" />;
      case 'rejected': return <XCircle className="w-5 h-5 text-red-500" />;
      case 'in_progress': return <Clock3 className="w-5 h-5 text-amber-500 animate-pulse" />;
      default: return <div className="w-5 h-5 rounded-full border-2 border-slate-300" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-slate-100 text-slate-600';
      case 'review': return 'bg-amber-100 text-amber-600';
      case 'approved': return 'bg-emerald-100 text-emerald-600';
      case 'rejected': return 'bg-red-100 text-red-600';
      case 'signed': return 'bg-blue-100 text-blue-600';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Header */}
      <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200">
        <div className="flex items-center gap-3">
          <div className={`px-4 py-2 rounded-lg font-semibold text-sm ${getStatusColor(workflow.status)}`}>
            {workflow.status.toUpperCase()}
          </div>
          <div className="text-sm text-slate-500">
            Step {workflow.current_step} of {workflow.steps.length}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {workflow.steps.map((step, i) => (
            <div key={step.id} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                step.status === 'completed' ? 'bg-emerald-100' :
                step.status === 'in_progress' ? 'bg-amber-100' :
                'bg-slate-100'
              }`}>
                {getStatusIcon(step.status)}
              </div>
              {i < workflow.steps.length - 1 && (
                <div className={`w-8 h-0.5 ${
                  step.status === 'completed' ? 'bg-emerald-400' : 'bg-slate-200'
                }`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-3">
        {workflow.steps.map((step, i) => (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`p-4 rounded-xl border-2 ${
              step.status === 'in_progress' ? 'border-amber-300 bg-amber-50/30' :
              step.status === 'completed' ? 'border-emerald-200 bg-emerald-50/30' :
              step.status === 'rejected' ? 'border-red-200 bg-red-50/30' :
              'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  step.status === 'completed' ? 'bg-emerald-100 text-emerald-600' :
                  step.status === 'in_progress' ? 'bg-amber-100 text-amber-600' :
                  step.status === 'rejected' ? 'bg-red-100 text-red-600' :
                  'bg-slate-100 text-slate-400'
                }`}>
                  {getStatusIcon(step.status)}
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">{step.name}</h4>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {step.assignee_name}
                    </span>
                    {step.due_date && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Due {step.due_date}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              
              {step.status === 'in_progress' && (
                <button
                  onClick={() => onStepComplete(step.id)}
                  className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors"
                >
                  Complete Step
                </button>
              )}
              
              {step.status === 'completed' && (
                <span className="text-xs text-emerald-600 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {step.completed_at || 'Completed'}
                </span>
              )}
            </div>
            
            {step.comments && (
              <div className="mt-3 p-3 bg-slate-50 rounded-lg text-sm text-slate-600">
                {step.comments}
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function ActivityFeed({ activities }: { activities: ActivityItem[] }) {
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'comment': return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case 'mention': return <AtSign className="w-4 h-4 text-purple-500" />;
      case 'approval': return <CheckCircle className="w-4 h-4 text-emerald-500" />;
      case 'status_change': return <ArrowRight className="w-4 h-4 text-amber-500" />;
      case 'assignment': return <User className="w-4 h-4 text-slate-500" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-3">
      {activities.map((activity, i) => (
        <motion.div
          key={activity.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="flex items-start gap-3 p-3 hover:bg-slate-50 rounded-lg transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-xs shrink-0">
            {activity.user_name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-medium text-slate-900">{activity.user_name}</span>
              {getActivityIcon(activity.type)}
              <span className="text-xs text-slate-400 ml-auto">{formatTime(activity.timestamp)}</span>
            </div>
            <p className="text-sm text-slate-600 line-clamp-2">{activity.content}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export function CollaborationPanel({ documentId, documentName = 'Contract', currentUserId = 'user-1', currentUserName = 'You', chunks = [] }: CollaborationPanelProps) {
  const [activeTab, setActiveTab] = useState<'comments' | 'workflow' | 'activity'>('comments');
  const [comments, setComments] = useState<Comment[]>([
    {
      id: '1',
      document_id: documentId,
      user_id: 'user-1',
      user_name: 'Sample User',
      content: '@John this indemnification clause looks concerning. The language is too broad and could expose us to unlimited liability.',
      created_at: new Date(Date.now() - 3600000).toISOString(),
      mentions: ['John'],
      replies: [
        {
          id: 'r1',
          document_id: documentId,
          user_id: 'user-2',
          user_name: 'John Miller',
          content: 'I agree. We should negotiate a cap at 2x annual fees. I\'ll draft the counter-proposal.',
          created_at: new Date(Date.now() - 1800000).toISOString(),
          mentions: [],
          status: 'active' as const,
        }
      ],
      status: 'active'
    },
    {
      id: '2',
      document_id: documentId,
      user_id: 'user-3',
      user_name: 'Lisa Park',
      content: 'Great progress on this contract. The termination terms look solid.',
      created_at: new Date(Date.now() - 7200000).toISOString(),
      mentions: [],
      replies: [],
      status: 'active'
    },
  ]);

  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'resolved' | 'flagged'>('all');
  const [newComment, setNewComment] = useState('');

  const handleSubmitComment = () => {
    if (newComment.trim()) {
      handleAddComment(newComment);
    }
  };

  const workflow: ApprovalWorkflow = {
    id: 'wf-1',
    document_id: documentId,
    status: 'review',
    current_step: 2,
    steps: [
      { id: 's1', name: 'Initial Review', role: 'reviewer', assignee_id: 'user-3', assignee_name: 'Lisa Park', status: 'completed', completed_at: new Date(Date.now() - 86400000).toISOString() },
      { id: 's2', name: 'Legal Review', role: 'admin', assignee_id: 'user-2', assignee_name: 'John Miller', status: 'in_progress', due_date: new Date(Date.now() + 172800000).toISOString() },
      { id: 's3', name: 'Final Approval', role: 'owner', assignee_id: 'user-1', assignee_name: 'Sample User', status: 'pending' },
    ],
    created_by: 'user-1',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date().toISOString()
  };

  const handleResolve = (commentId: string) => {
    setComments(comments.map(c =>
      c.id === commentId ? { ...c, status: 'resolved' as const } : c
    ));
  };

  const handleAddComment = (commentText: string) => {
    if (!commentText.trim()) return;

    const comment: Comment = {
      id: `comment-${Date.now()}`,
      document_id: documentId,
      user_id: currentUserId,
      user_name: currentUserName,
      content: commentText,
      created_at: new Date().toISOString(),
      mentions: [],
      replies: [],
      status: 'active'
    };

    setComments([comment, ...comments]);
    setNewComment('');
  };

  const handleFlag = (commentId: string) => {
    setComments(comments.map(c =>
      c.id === commentId ? { ...c, status: 'flagged' as const } : c
    ));
  };

  const reviewers: Reviewer[] = [
    { id: 'user-1', name: 'Sample User', email: 'sample@example.com', role: 'owner', status: 'online', last_seen: new Date().toISOString() },
    { id: 'user-2', name: 'John Miller', email: 'john@example.com', role: 'admin', status: 'online', last_seen: new Date().toISOString() },
    { id: 'user-3', name: 'Lisa Park', email: 'lisa@example.com', role: 'reviewer', status: 'offline', last_seen: new Date(Date.now() - 3600000).toISOString() },
  ];

  const activities: ActivityItem[] = [
    { id: 'a1', type: 'comment', user_name: 'Sample User', content: 'Commented on indemnification clause', timestamp: new Date(Date.now() - 3600000).toISOString(), document_id: documentId },
    { id: 'a2', type: 'approval', user_name: 'John Miller', content: 'Approved liability cap section', timestamp: new Date(Date.now() - 7200000).toISOString(), document_id: documentId },
    { id: 'a3', type: 'status_change', user_name: 'Lisa Park', content: 'Changed status to Under Review', timestamp: new Date(Date.now() - 10800000).toISOString(), document_id: documentId },
  ];

  const filteredComments = comments.filter(c => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Users className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Collaborative Review</h2>
              <p className="text-slate-300 text-sm">Comments, approvals, and team collaboration</p>
            </div>
          </div>
          
          {/* Reviewers */}
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {reviewers.slice(0, 3).map((reviewer, i) => (
                <div
                  key={reviewer.id}
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-sm border-2 border-slate-700"
                  title={`${reviewer.name} - ${reviewer.role}`}
                >
                  {reviewer.name.charAt(0)}
                  {reviewer.status === 'online' && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border border-slate-700" />
                  )}
                </div>
              ))}
            </div>
            <span className="text-sm text-slate-300">{reviewers.length} reviewers</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 p-1 bg-white/10 rounded-xl w-fit">
          {[
            { id: 'comments', label: 'Comments', icon: MessageSquare, count: comments.length },
            { id: 'workflow', label: 'Approval', icon: CheckCircle, count: 0 },
            { id: 'activity', label: 'Activity', icon: Clock, count: 0 }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.count > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-xs ${
                  activeTab === tab.id ? 'bg-emerald-100 text-emerald-600' : 'bg-white/20'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Comments Tab */}
      {activeTab === 'comments' && (
        <div className="space-y-6">
          {/* New Comment Input */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                {currentUserName.charAt(0)}
              </div>
              <div className="flex-1">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment... Use @ to mention someone"
                  rows={3}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 resize-none"
                />
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowMentionPicker(!showMentionPicker)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg flex items-center gap-1"
                    >
                      <AtSign className="w-3.5 h-3.5" />
                      Mention
                    </button>
                    <select className="px-3 py-1.5 text-xs bg-slate-100 border-0 rounded-lg">
                      <option>All sections</option>
                      {chunks.slice(0, 5).map((chunk, i) => (
                        <option key={i} value={chunk.id}>{chunk.clause_title || `Section ${i + 1}`}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={handleSubmitComment}
                    disabled={!newComment.trim()}
                    className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Post
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Filter */}
          <div className="flex items-center gap-2">
            {(['all', 'active', 'resolved', 'flagged'] as const).map(status => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-all capitalize ${
                  filterStatus === status
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Comments List */}
          <div className="space-y-4">
            {filteredComments.map(comment => (
              <CommentCard
                key={comment.id}
                comment={comment}
                onReply={() => {}}
                onResolve={() => handleResolve(comment.id)}
                onFlag={() => handleFlag(comment.id)}
              />
            ))}
            
            {filteredComments.length === 0 && (
              <div className="text-center py-12 bg-slate-50 rounded-2xl">
                <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No comments found</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Workflow Tab */}
      {activeTab === 'workflow' && (
        <div className="space-y-6">
          <ApprovalWorkflowView
            workflow={workflow}
            onStepComplete={(stepId) => console.log('Complete step:', stepId)}
          />
          
          {/* Workflow Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button className="flex-1 py-3 px-6 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <CheckCircle className="w-4 h-4" />
              Approve Document
            </button>
            <button className="py-3 px-6 bg-amber-100 text-amber-600 font-medium rounded-xl hover:bg-amber-200 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <AlertCircle className="w-4 h-4" />
              Request Changes
            </button>
            <button className="py-3 px-6 bg-red-100 text-red-600 font-medium rounded-xl hover:bg-red-200 transition-colors flex items-center justify-center gap-2 min-h-[48px]">
              <XCircle className="w-4 h-4" />
              Reject
            </button>
          </div>
        </div>
      )}

      {/* Activity Tab */}
      {activeTab === 'activity' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-500" />
            Recent Activity
          </h3>
          <ActivityFeed activities={activities} />
        </div>
      )}

      {/* Invite Team Member Modal (placeholder) */}
      <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-semibold text-slate-900">Invite Team Members</h4>
            <p className="text-sm text-slate-500">Collaborate with your team on this contract</p>
          </div>
          <button className="px-4 py-2 bg-white border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            Invite
          </button>
        </div>
      </div>
    </div>
  );
}