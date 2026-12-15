"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  Settings, Users, Shield, Key, Plus, Copy, Check, Trash2, 
  Edit, MoreHorizontal, Search, Filter, Mail, Clock, AlertCircle,
  CheckCircle, XCircle, ChevronRight, Building, UserPlus, Crown
} from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  avatar?: string;
  status: 'active' | 'pending' | 'invited';
  joined_at: string;
  last_active?: string;
  can_edit: boolean;
  can_delete: boolean;
  can_invite: boolean;
  can_manage_billing: boolean;
}

interface TeamSettings {
  team_id: string;
  team_name: string;
  plan: 'free' | 'pro' | 'enterprise';
  max_members: number;
  current_members: number;
  created_at: string;
}

interface TeamManagementPanelProps {
  currentUserId?: string;
  currentUserRole?: 'owner' | 'admin' | 'member' | 'viewer';
}

function MemberCard({ member, onEdit, onRemove, currentUserRole }: {
  member: TeamMember;
  onEdit: () => void;
  onRemove: () => void;
  currentUserRole: string;
}) {
  const [copied, setCopied] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const roleColors = {
    owner: 'bg-amber-100 text-amber-700',
    admin: 'bg-purple-100 text-purple-700',
    member: 'bg-blue-100 text-blue-700',
    viewer: 'bg-slate-100 text-slate-600'
  };

  const roleLabels = {
    owner: 'Owner',
    admin: 'Admin',
    member: 'Member',
    viewer: 'Viewer'
  };

  const canModify = currentUserRole === 'owner' || (currentUserRole === 'admin' && member.role !== 'owner');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl border border-slate-200 p-4 hover:border-emerald-200 transition-all"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold">
            {member.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-slate-900">{member.name}</h4>
              {member.role === 'owner' && <Crown className="w-4 h-4 text-amber-500" />}
            </div>
            <p className="text-sm text-slate-500">{member.email}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-lg text-xs font-medium ${roleColors[member.role as keyof typeof roleColors]}`}>
            {roleLabels[member.role as keyof typeof roleLabels]}
          </span>
          
          {member.status === 'pending' && (
            <span className="px-3 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-600 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Pending
            </span>
          )}
          
          {canModify && (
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
                    onClick={() => {
                      onEdit();
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Change Role
                  </button>
                  <button
                    onClick={() => {
                      onRemove();
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>Joined {new Date(member.joined_at).toLocaleDateString()}</span>
        {member.last_active && <span>Last active {member.last_active}</span>}
      </div>
    </motion.div>
  );
}

function InviteModal({ onClose, onInvite }: { onClose: () => void; onInvite: (email: string, role: string) => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(false);

  const handleInvite = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    onInvite(email, role);
    setLoading(false);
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
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"
      >
        <h3 className="text-xl font-bold text-slate-900 mb-6">Invite Team Member</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400"
            >
              <option value="member">Member - Can analyze contracts</option>
              <option value="admin">Admin - Can manage team & billing</option>
              <option value="viewer">Viewer - Read-only access</option>
            </select>
          </div>
        </div>
        
        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-slate-100 text-slate-600 font-medium rounded-xl hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleInvite}
            disabled={!email || loading}
            className="flex-1 py-2.5 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Clock className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            Send Invite
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function RolePermissionMatrix({ plan }: { plan: string }) {
  const permissions = [
    { name: 'Upload & Analyze Contracts', roles: ['owner', 'admin', 'member'] },
    { name: 'View All Team Contracts', roles: ['owner', 'admin', 'member', 'viewer'] },
    { name: 'Export Reports', roles: ['owner', 'admin', 'member'] },
    { name: 'Comment & Collaborate', roles: ['owner', 'admin', 'member'] },
    { name: 'Invite Team Members', roles: ['owner', 'admin'] },
    { name: 'Manage Roles & Permissions', roles: ['owner', 'admin'] },
    { name: 'View & Manage Billing', roles: ['owner'] },
    { name: 'Delete Team', roles: ['owner'] },
  ];

  const roleList = ['owner', 'admin', 'member', 'viewer'];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
        <Shield className="w-5 h-5 text-emerald-600" />
        Role Permissions
      </h3>
      
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Permission</th>
              {roleList.map(role => (
                <th key={role} className="text-center py-3 px-4 text-sm font-semibold text-slate-600 capitalize">
                  {role}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((perm, i) => (
              <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-3 px-4 text-sm text-slate-700">{perm.name}</td>
                {roleList.map(role => (
                  <td key={role} className="text-center py-3 px-4">
                    {perm.roles.includes(role) ? (
                      <CheckCircle className="w-5 h-5 text-emerald-500 mx-auto" />
                    ) : (
                      <XCircle className="w-5 h-5 text-slate-300 mx-auto" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TeamManagementPanel({ currentUserId = 'user-1', currentUserRole = 'owner' }: TeamManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [teamSettings, setTeamSettings] = useState<TeamSettings>({
    team_id: 'team-1',
    team_name: 'Acme Corp Legal',
    plan: 'pro',
    max_members: 5,
    current_members: 4,
    created_at: new Date(Date.now() - 30 * 86400000).toISOString()
  });
  
  const [members, setMembers] = useState<TeamMember[]>([
    {
      id: '1',
      name: 'Sample User',
      email: 'sarah@acmecorp.com',
      role: 'owner',
      status: 'active',
      joined_at: new Date(Date.now() - 60 * 86400000).toISOString(),
      last_active: '2 minutes ago',
      can_edit: false,
      can_delete: false,
      can_invite: true,
      can_manage_billing: true
    },
    {
      id: '2',
      name: 'John Miller',
      email: 'john@acmecorp.com',
      role: 'admin',
      status: 'active',
      joined_at: new Date(Date.now() - 45 * 86400000).toISOString(),
      last_active: '1 hour ago',
      can_edit: true,
      can_delete: true,
      can_invite: true,
      can_manage_billing: true
    },
    {
      id: '3',
      name: 'Lisa Park',
      email: 'lisa@acmecorp.com',
      role: 'member',
      status: 'active',
      joined_at: new Date(Date.now() - 30 * 86400000).toISOString(),
      last_active: '3 hours ago',
      can_edit: false,
      can_delete: false,
      can_invite: false,
      can_manage_billing: false
    },
    {
      id: '4',
      name: 'Mike Johnson',
      email: 'mike@acmecorp.com',
      role: 'viewer',
      status: 'pending',
      joined_at: new Date().toISOString(),
      can_edit: false,
      can_delete: false,
      can_invite: false,
      can_manage_billing: false
    }
  ]);

  const filteredMembers = members.filter(m => {
    if (filterRole !== 'all' && m.role !== filterRole) return false;
    if (searchQuery) {
      return m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
             m.email.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const handleInvite = (email: string, role: string) => {
    const newMember: TeamMember = {
      id: `member-${Date.now()}`,
      name: email.split('@')[0],
      email,
      role: role as any,
      status: 'invited',
      joined_at: new Date().toISOString(),
      can_edit: false,
      can_delete: false,
      can_invite: false,
      can_manage_billing: false
    };
    setMembers([...members, newMember]);
  };

  const handleRemove = (memberId: string) => {
    setMembers(members.filter(m => m.id !== memberId));
  };

  const handleRoleChange = (memberId: string, newRole: string) => {
    setMembers(members.map(m => 
      m.id === memberId ? { ...m, role: newRole as any } : m
    ));
  };

  const planFeatures = {
    free: { name: 'Free', max: 1, features: ['1 user', '7 contracts/month', 'Basic analysis'] },
    pro: { name: 'Pro', max: 5, features: ['5 users', 'Unlimited contracts', 'Team collaboration', 'Priority support'] },
    enterprise: { name: 'Enterprise', max: -1, features: ['Unlimited users', 'Unlimited everything', 'API access', 'Custom KB', 'SSO'] }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-4 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
              <Building className="w-6 sm:w-7 h-6 sm:h-7 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">{teamSettings.team_name}</h2>
              <p className="text-slate-300 text-xs sm:text-sm">Manage your team and permissions</p>
            </div>
          </div>
          
          <div className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-semibold text-sm ${
            teamSettings.plan === 'enterprise' ? 'bg-purple-500' :
            teamSettings.plan === 'pro' ? 'bg-emerald-500' :
            'bg-slate-500'
          }`}>
            {planFeatures[teamSettings.plan as keyof typeof planFeatures].name} Plan
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-3xl font-bold">{members.length}</div>
            <div className="text-xs sm:text-sm text-slate-400">Team Members</div>
          </div>
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-3xl font-bold">
              {teamSettings.max_members === -1 ? '∞' : `${members.length}/${teamSettings.max_members}`}
            </div>
            <div className="text-xs sm:text-sm text-slate-400">Seats Used</div>
          </div>
          <div className="p-3 sm:p-4 bg-white/10 rounded-xl text-center">
            <div className="text-xl sm:text-3xl font-bold">{members.filter(m => m.status === 'active').length}</div>
            <div className="text-xs sm:text-sm text-slate-400">Active</div>
          </div>
        </div>
      </div>

      {/* Search & Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team members..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-400 min-h-[48px]"
          />
        </div>
        
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="px-3 sm:px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm min-h-[44px]"
          >
            <option value="all">All Roles</option>
            <option value="owner">Owners</option>
            <option value="admin">Admins</option>
            <option value="member">Members</option>
            <option value="viewer">Viewers</option>
          </select>
          
          <button
            onClick={() => setShowInviteModal(true)}
            className="px-4 sm:px-6 py-2.5 sm:py-3 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-2 min-h-[44px] w-full sm:w-fit justify-center"
          >
            <UserPlus className="w-4 h-4" />
            Invite
          </button>
        </div>
      </div>

      {/* Team Members */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredMembers.map(member => (
          <MemberCard
            key={member.id}
            member={member}
            onEdit={() => handleRoleChange(member.id, 'member')}
            onRemove={() => handleRemove(member.id)}
            currentUserRole={currentUserRole}
          />
        ))}
      </div>

      {/* Role Permissions Matrix */}
      <RolePermissionMatrix plan={teamSettings.plan} />

      {/* Plan Upgrade CTA */}
      {teamSettings.plan !== 'enterprise' && members.length >= teamSettings.max_members && (
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold mb-2">Upgrade Your Plan</h3>
              <p className="text-white/80">
                You've reached your team member limit. Upgrade to {teamSettings.plan === 'free' ? 'Pro' : 'Enterprise'} for more seats.
              </p>
            </div>
            <button className="px-6 py-3 bg-white text-emerald-600 font-semibold rounded-xl hover:bg-emerald-50 transition-colors">
              Upgrade Now
            </button>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteModal
          onClose={() => setShowInviteModal(false)}
          onInvite={handleInvite}
        />
      )}
    </div>
  );
}