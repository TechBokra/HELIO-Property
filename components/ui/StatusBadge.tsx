
import React, { useContext } from 'react';
import { LanguageContext } from '../shared/LanguageContext';

export type StatusType = 
  | 'new' | 'active' | 'pending' | 'reviewed' | 'approved' | 'rejected' | 'assigned' 
  | 'in-progress' | 'closed' | 'contacted' | 'site-visit' | 'quoted' | 'completed' 
  | 'cancelled' | 'paid' | 'failed' | 'refunded' | 'reviewing' | 'draft' | 'inactive' 
  | 'sold' | 'disabled' | 'archived' | 'suspended';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const statusConfig: Record<string, string> = {
  // Positive / Success
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800',
  approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800',
  paid: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800',
  
  // Neutral / Info
  new: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800',
  assigned: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800',
  contacted: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 border-sky-200 dark:border-sky-800',
  quoted: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
  
  // Warning / Pending
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
  reviewed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
  reviewing: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
  'in-progress': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800',
  'site-visit': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800',
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  
  // Negative / Error
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800',
  closed: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  inactive: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  disabled: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  refunded: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700',
  sold: 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900 border-gray-800 dark:border-gray-200',
  
  // Other potential statuses
  archived: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300 border-gray-300',
  suspended: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 border-orange-200'
};

/** Words shown on the badge; the raw value stays the key for colours and logic. */
export const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  new: { ar: 'جديد', en: 'New' },
  active: { ar: 'نشط', en: 'Active' },
  pending: { ar: 'قيد المراجعة', en: 'Pending' },
  reviewed: { ar: 'تمت المراجعة', en: 'Reviewed' },
  reviewing: { ar: 'جاري المراجعة', en: 'Reviewing' },
  approved: { ar: 'مقبول', en: 'Approved' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  assigned: { ar: 'متحوّل', en: 'Assigned' },
  'in-progress': { ar: 'قيد التنفيذ', en: 'In progress' },
  in_progress: { ar: 'قيد التنفيذ', en: 'In progress' },
  closed: { ar: 'مقفول', en: 'Closed' },
  contacted: { ar: 'تم التواصل', en: 'Contacted' },
  'site-visit': { ar: 'معاينة', en: 'Site visit' },
  quoted: { ar: 'تم التسعير', en: 'Quoted' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
  paid: { ar: 'مدفوع', en: 'Paid' },
  failed: { ar: 'فشل', en: 'Failed' },
  refunded: { ar: 'مسترد', en: 'Refunded' },
  draft: { ar: 'مسودة', en: 'Draft' },
  inactive: { ar: 'غير نشط', en: 'Inactive' },
  sold: { ar: 'اتباع', en: 'Sold' },
  disabled: { ar: 'متوقف', en: 'Disabled' },
  archived: { ar: 'مؤرشف', en: 'Archived' },
  suspended: { ar: 'موقوف', en: 'Suspended' },
  converted: { ar: 'اتحوّل لعقار', en: 'Converted' },
  published: { ar: 'منشور', en: 'Published' },
  submitted: { ar: 'مقدَّم', en: 'Submitted' },
  accepted: { ar: 'مقبول', en: 'Accepted' },
  expired: { ar: 'منتهي', en: 'Expired' },
  verified: { ar: 'موثّق', en: 'Verified' },
  unverified: { ar: 'غير موثّق', en: 'Unverified' },
  open: { ar: 'مفتوح', en: 'Open' },
  resolved: { ar: 'اتحل', en: 'Resolved' },
  won: { ar: 'اتكسب', en: 'Won' },
  lost: { ar: 'اتخسر', en: 'Lost' },
};

const defaultStyle = 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700';

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  // Normalize status key (handle case sensitivity)
  const statusKey = (status || '').toLowerCase();
  // Safe outside a LanguageProvider (defaults to Arabic, the site's main language).
  const language = useContext(LanguageContext)?.language || 'ar';
  const label = STATUS_LABELS[statusKey]?.[language === 'en' ? 'en' : 'ar'] || (status || '—').replace(/[-_]/g, ' ');
  
  // Lookup style or fallback
  const styles = statusConfig[statusKey] || defaultStyle;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize whitespace-nowrap ${styles} ${className}`}
    >
      {label}
    </span>
  );
};
