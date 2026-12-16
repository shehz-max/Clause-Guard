"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, AlertTriangle, DollarSign, Bell, Flag, Download, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { format, differenceInDays, addDays, isPast, isFuture } from "date-fns";

const categoryConfig: Record<string, { icon: any; color: string; bg: string; border: string; label: string }> = {
  expiry: { icon: Clock, color: "text-[#c8102e]", bg: "bg-[#fdf0f2]", border: "border-red-200", label: "Expiry" },
  renewal: { icon: Calendar, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", label: "Renewal" },
  payment: { icon: DollarSign, color: "text-[#1e7a44]", bg: "bg-[#e7f2ea]", border: "border-[#e7f2ea]", label: "Payment" },
  notice: { icon: Bell, color: "text-[#9a6206]", bg: "bg-[#f7ecd4]", border: "border-amber-200", label: "Notice" },
  milestone: { icon: Flag, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200", label: "Milestone" },
  other: { icon: Calendar, color: "text-[#3d4450]", bg: "bg-[#f4f2ec]", border: "border-[#e2ded2]", label: "Other" },
};

const urgencyConfig: Record<string, { label: string; color: string; ring: string }> = {
  high: { label: "Urgent", color: "bg-[#fdf0f2] text-red-700 border-red-200", ring: "border-red-500" },
  medium: { label: "Upcoming", color: "bg-[#f7ecd4] text-[#9a6206] border-amber-200", ring: "border-[#9a6206]" },
  low: { label: "Scheduled", color: "bg-[#e7f2ea] text-[#1e7a44] border-[#e7f2ea]", ring: "border-[#c8102e]" },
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
      <span className="text-xs font-medium px-2 py-1 bg-[#f4f2ec] text-[#3d4450] rounded-lg">
        Past due
      </span>
    );
  }
  
  if (daysRemaining === 0) {
    return (
      <span className="text-xs font-semibold px-2 py-1 bg-[#fdf0f2] text-red-700 rounded-lg animate-pulse">
        Today!
      </span>
    );
  }
  
  if (daysRemaining <= 7) {
    return (
      <span className="text-xs font-semibold px-2 py-1 bg-[#fdf0f2] text-red-700 rounded-lg">
        {daysRemaining} day{daysRemaining !== 1 ? 's' : ''}
      </span>
    );
  }
  
  if (daysRemaining <= 30) {
    return (
      <span className="text-xs font-medium px-2 py-1 bg-[#f7ecd4] text-[#9a6206] rounded-lg">
        {daysRemaining} days
      </span>
    );
  }
  
  return (
    <span className="text-xs font-medium px-2 py-1 bg-[#f4f2ec] text-[#3d4450] rounded-lg">
      {daysRemaining} days
    </span>
  );
}

function DateCard({ date, index }: { date: any; index: number }) {
  const cat = categoryConfig[date.category] || categoryConfig.other;
  const urg = urgencyConfig[date.urgency] || urgencyConfig.low;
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
          ? 'bg-[#fdf0f2]/50 border-red-200 hover:border-red-300' 
          : date.urgency === 'medium'
          ? 'bg-[#f7ecd4]/50 border-amber-200 hover:border-amber-300'
          : 'bg-white border-[#e2ded2] hover:border-[#d8d3c6]'
      }`}
    >
      <div className="flex items-start gap-4">
        <div className={`w-12 h-12 ${cat.bg} border ${cat.border} rounded-xl flex items-center justify-center shrink-0`}>
          <Icon className={`w-6 h-6 ${cat.color}`} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="font-semibold text-[#171b22]">{date.label}</span>
            <span className={`text-xs font-medium px-2 py-1 rounded-lg ${urg.color}`}>
              {urg.label}
            </span>
            {daysRemaining >= 0 && <CountdownBadge daysRemaining={daysRemaining} />}
          </div>
          
          <div className="flex items-center gap-4">
            <p className={`text-sm font-medium ${cat.color}`}>
              {formattedDate}
            </p>
            {date.description && <p className="text-xs text-[#5c6470]">{date.description}</p>}
          </div>
          {date.source_quote && <blockquote className="mt-3 text-xs leading-relaxed text-[#3d4450] bg-white/70 border-l-2 border-[#c8102e] pl-3 py-1">“{date.source_quote}”<span className="block text-[#8a919d] mt-1">{date.clause_title || 'Source clause'}{date.page_number ? ` · page ${date.page_number}` : ''}</span></blockquote>}
          {!date.source_quote && <p className="mt-2 text-xs text-[#9a6206]">Legacy date without a recorded citation. Re-run analysis to cite it.</p>}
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
DESCRIPTION:${d.category} - ${d.urgency} urgency${d.source_quote ? ` - Source: ${String(d.source_quote).replace(/\n/g,' ')}` : ''}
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
      className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#e2ded2] rounded-xl text-sm font-medium text-[#3d4450] hover:text-[#171b22] hover:border-[#d8d3c6] transition-all"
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
      className="bg-white border border-[#e2ded2] rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="p-6 border-b border-[#e2ded2]">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#e7f2ea] to-[#e7f2ea] border border-[#e7f2ea] flex items-center justify-center text-[#1e7a44]">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#171b22]">Key Dates & Deadlines</h2>
              <p className="text-sm text-[#5c6470]">{keyDates.length} time-sensitive {keyDates.length === 1 ? 'item' : 'items'}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Status Badges */}
            {urgentCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fdf0f2] text-[#c8102e] text-xs font-semibold border border-red-100">
                <AlertTriangle className="w-3.5 h-3.5" />
                {urgentCount} urgent
              </div>
            )}
            {upcomingCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f7ecd4] text-[#9a6206] text-xs font-semibold border border-[#f7ecd4]">
                <Clock className="w-3.5 h-3.5" />
                {upcomingCount} upcoming
              </div>
            )}
            
            <ExportCalendarButton keyDates={keyDates} />
          </div>
        </div>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-3 border-b border-[#e2ded2]">
        {[
          { label: 'Renewals', count: keyDates.filter(d => d.category === 'renewal').length, color: 'text-blue-600' },
          { label: 'Payments', count: keyDates.filter(d => d.category === 'payment').length, color: 'text-[#1e7a44]' },
          { label: 'Notices', count: keyDates.filter(d => d.category === 'notice').length, color: 'text-[#9a6206]' },
        ].map((stat, i) => (
          <div key={i} className={`p-3 sm:p-4 text-center ${i > 0 ? 'border-l border-[#e2ded2]' : ''}`}>
            <div className={`text-xl sm:text-2xl font-bold ${stat.color}`}>{stat.count}</div>
            <div className="text-xs sm:text-sm text-[#5c6470]">{stat.label}</div>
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
      <div className="p-4 bg-[#f4f2ec] border-t border-[#e2ded2] text-center">
        <p className="text-xs text-[#5c6470]">
          Only absolute, cited dates are exported to your calendar. Relative obligations need their trigger date first.
        </p>
      </div>
    </motion.section>
  );
}