"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, AlertTriangle, DollarSign, Bell, Flag, Download, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { format, differenceInDays, addDays, isPast, isFuture } from "date-fns";

const categoryConfig: Record<string, { icon: any; color: string; bg: string; border: string; label: string }> = {
  expiry: { icon: Clock, color: "text-red-600", bg: "bg-red-50", border: "border-red-200", label: "Expiry" },
  renewal: { icon: Calendar, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", label: "Renewal" },
  payment: { icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", label: "Payment" },
  notice: { icon: Bell, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200", label: "Notice" },
  milestone: { icon: Flag, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200", label: "Milestone" },
  other: { icon: Calendar, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200", label: "Other" },
};

const urgencyConfig: Record<string, { label: string; color: string; ring: string }> = {
  high: { label: "Urgent", color: "bg-red-100 text-red-700 border-red-200", ring: "border-red-500" },
  medium: { label: "Upcoming", color: "bg-amber-100 text-amber-700 border-amber-200", ring: "border-amber-500" },
  low: { label: "Scheduled", color: "bg-emerald-100 text-emerald-700 border-emerald-200", ring: "border-emerald-500" },
};

function getDaysRemaining(dateStr: string, type: string): number {
  if (type === 'absolute') {
    const targetDate = new Date(dateStr);
    return differenceInDays(targetDate, new Date());
  }
  return -1; // Can't calculate for relative dates
}

function CountdownBadge({ daysRemaining }: { daysRemaining: number }) {
  if (daysRemaining < 0) {
    return (
      <span className="text-xs font-medium px-2 py-1 bg-slate-100 text-slate-600 rounded-lg">
        Past due
      </span>
    );
  }
  
  if (daysRemaining === 0) {
    return (
      <span className="text-xs font-semibold px-2 py-1 bg-red-100 text-red-700 rounded-lg animate-pulse">
        Today!
      </span>
    );
  }
  
  if (daysRemaining <= 7) {
    return (
      <span className="text-xs font-semibold px-2 py-1 bg-red-100 text-red-700 rounded-lg">
        {daysRemaining} day{daysRemaining !== 1 ? 's' : ''}
      </span>
    );
  }
  
  if (daysRemaining <= 30) {
    return (
      <span className="text-xs font-medium px-2 py-1 bg-amber-100 text-amber-700 rounded-lg">
        {daysRemaining} days
      </span>
    );
  }
  
  return (
    <span className="text-xs font-medium px-2 py-1 bg-slate-100 text-slate-600 rounded-lg">
      {daysRemaining} days
    </span>
  );
}

function DateCard({ date, index }: { date: any; index: number }) {
  const cat = categoryConfig[date.category] || categoryConfig.other;
  const urg = urgencyConfig[date.urgency];
  const Icon = cat.icon;
  const daysRemaining = date.type === 'absolute' ? getDaysRemaining(date.date, date.type) : -1;
  
  const formattedDate = date.type === 'absolute' 
    ? format(new Date(date.date), 'MMM d, yyyy')
    : date.date;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`p-4 rounded-xl border-2 transition-all hover:shadow-md ${
        date.urgency === 'high' 
          ? 'bg-red-50/50 border-red-200 hover:border-red-300' 
          : date.urgency === 'medium'
          ? 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
          : 'bg-white border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-start gap-4">
        <div className={`w-12 h-12 ${cat.bg} border ${cat.border} rounded-xl flex items-center justify-center shrink-0`}>
          <Icon className={`w-6 h-6 ${cat.color}`} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="font-semibold text-slate-900">{date.label}</span>
            <span className={`text-xs font-medium px-2 py-1 rounded-lg ${urg.color}`}>
              {urg.label}
            </span>
            {daysRemaining >= 0 && <CountdownBadge daysRemaining={daysRemaining} />}
          </div>
          
          <div className="flex items-center gap-4">
            <p className={`text-sm font-medium ${cat.color}`}>
              {formattedDate}
            </p>
            {date.description && (
              <p className="text-xs text-slate-500 truncate max-w-[200px]">
                {date.description}
              </p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ExportCalendarButton({ keyDates }: { keyDates: any[] }) {
  const generateICS = () => {
    const events = keyDates
      .filter(d => d.type === 'absolute')
      .map(d => {
        const date = new Date(d.date);
        const startDate = format(date, "yyyyMMdd");
        const endDate = format(addDays(date, 1), "yyyyMMdd");
        
        return `BEGIN:VEVENT
DTSTART;VALUE=DATE:${startDate}
DTEND;VALUE=DATE:${endDate}
SUMMARY:${d.label}
DESCRIPTION:${d.category} - ${d.urgency} urgency
UID:${d.label.replace(/\s/g, '-')}-${Date.now()}@clauseguard
END:VEVENT`;
      })
      .join('\n');

    return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//ClauseGuard//Contract Deadlines//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
${events}
END:VCALENDAR`;
  };

  const handleExport = () => {
    const icsContent = generateICS();
    const blob = new Blob([icsContent], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contract-deadlines.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      onClick={handleExport}
      className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-all"
      title="Export to calendar"
    >
      <Download className="w-4 h-4" />
      Export .ics
    </button>
  );
}

export function DeadlineTimeline({ keyDates }: { keyDates: any[] }) {
  const [view, setView] = useState<'list' | 'timeline'>('list');
  
  if (!keyDates || keyDates.length === 0) return null;

  // Sort by urgency then date
  const sorted = [...keyDates].sort((a, b) => {
    const urgencyOrder = { high: 0, medium: 1, low: 2 };
    if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency]) {
      return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    }
    if (a.type === 'absolute' && b.type === 'absolute') {
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    }
    return 0;
  });

  const urgentCount = sorted.filter(d => d.urgency === 'high').length;
  const upcomingCount = sorted.filter(d => d.urgency === 'medium').length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Key Dates & Deadlines</h2>
              <p className="text-sm text-slate-500">{keyDates.length} time-sensitive items</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Status Badges */}
            {urgentCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold border border-red-100">
                <AlertTriangle className="w-3.5 h-3.5" />
                {urgentCount} urgent
              </div>
            )}
            {upcomingCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-600 text-xs font-semibold border border-amber-100">
                <Clock className="w-3.5 h-3.5" />
                {upcomingCount} upcoming
              </div>
            )}
            
            <ExportCalendarButton keyDates={keyDates} />
          </div>
        </div>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-3 border-b border-slate-100">
        {[
          { label: 'Renewals', count: keyDates.filter(d => d.category === 'renewal').length, color: 'text-blue-600' },
          { label: 'Payments', count: keyDates.filter(d => d.category === 'payment').length, color: 'text-emerald-600' },
          { label: 'Notices', count: keyDates.filter(d => d.category === 'notice').length, color: 'text-amber-600' },
        ].map((stat, i) => (
          <div key={i} className={`p-3 sm:p-4 text-center ${i > 0 ? 'border-l border-slate-100' : ''}`}>
            <div className={`text-xl sm:text-2xl font-bold ${stat.color}`}>{stat.count}</div>
            <div className="text-xs sm:text-sm text-slate-500">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Date List */}
      <div className="p-6 space-y-3 max-h-[500px] overflow-y-auto">
        {sorted.map((date, i) => (
          <DateCard key={i} date={date} index={i} />
        ))}
      </div>

      {/* Footer */}
      <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
        <p className="text-xs text-slate-500">
          Export dates to your calendar or set reminders for critical deadlines
        </p>
      </div>
    </motion.section>
  );
}