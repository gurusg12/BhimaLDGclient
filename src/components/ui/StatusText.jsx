const STATUS_STYLES = {
  active: 'text-emerald-700',
  verified: 'text-emerald-700',
  received: 'text-emerald-700',
  settled: 'text-emerald-700',
  remitted: 'text-emerald-700',
  posted: 'text-emerald-700',
  closed: 'text-emerald-700',
  sent: 'text-emerald-700',
  approved: 'text-emerald-700',
  ok: 'text-emerald-700',

  pending: 'text-amber-700',
  draft: 'text-slate-600',
  trial: 'text-blue-700',
  partial: 'text-amber-700',
  upcoming: 'text-blue-700',
  intimated: 'text-amber-700',
  documents_pending: 'text-amber-700',
  documents_requested: 'text-amber-700',
  submitted: 'text-blue-700',
  under_review: 'text-blue-700',
  paid_up: 'text-slate-700',
  unread: 'text-blue-700',

  lapsed: 'text-rose-700',
  overdue: 'text-rose-700',
  suspended: 'text-rose-700',
  rejected: 'text-rose-700',
  reversed: 'text-rose-700',
  cancelled: 'text-rose-700',
  expired: 'text-rose-700',
  defaulted: 'text-rose-700',
  locked: 'text-rose-700',
  failed: 'text-rose-700',
  inactive: 'text-slate-500',
  adjusted: 'text-slate-500',
  read: 'text-slate-500',
  matured: 'text-indigo-700',
  surrendered: 'text-slate-600',
  claim_settled: 'text-indigo-700',
};

export function StatusText({ status, label }) {
  const key = String(status || '').toLowerCase();
  const color = STATUS_STYLES[key] || 'text-slate-700';
  const display = label || String(status || '—').replace(/_/g, ' ');
  return (
    <span className={`text-xs font-semibold capitalize whitespace-nowrap ${color}`}>
      {display}
    </span>
  );
}
