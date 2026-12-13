import { useCallback, useEffect, useState } from 'react';
import { Download, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, todayInputDate } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

const EXPORTS = [
  { id: 'customers', label: 'Customers CSV' },
  { id: 'policies', label: 'Policies CSV' },
  { id: 'collections', label: 'Collections CSV' },
  { id: 'commissions', label: 'Commissions CSV' },
  { id: 'income', label: 'Agency Income CSV' },
  { id: 'expenses', label: 'Agency Expenses CSV' },
];

export function ReportsPage() {
  const { showToast } = useToast();
  const [fromDate, setFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(todayInputDate());
  const [dueDays, setDueDays] = useState(30);
  const [financials, setFinancials] = useState(null);
  const [dueReport, setDueReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [waTarget, setWaTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [finRes, dueRes] = await Promise.all([
        api.get('/reports/financials', { params: { fromDate, toDate } }),
        api.get('/reports/due-policies', { params: { days: dueDays } }),
      ]);
      setFinancials(finRes.data.data);
      setDueReport(dueRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, dueDays, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownloadCsv = async (dataset) => {
    try {
      const res = await api.get(`/reports/export/${dataset}`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bimaledger_${dataset}_${todayInputDate()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Exported ${dataset}.csv`);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Financial Reports & Exports</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Agency Profit & Loss statement cleanly separated from fiduciary customer premium collections.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">From</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white" />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">To</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white" />
          </div>
        </div>
      </div>

      {/* CSV Export Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900">Data Exports (CSV)</h3>
        <p className="text-xs text-slate-500 mt-0.5">Download live SQLite records with spreadsheet formula protection.</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {EXPORTS.map((exp) => (
            <button
              key={exp.id}
              type="button"
              onClick={() => handleDownloadCsv(exp.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              {exp.label}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <TableSkeleton columns={4} rows={6} />
      ) : (
        financials && (
          <>
            {/* Agency P&L vs Fiduciary Collections */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Agency Profit & Loss (Agency Funds Only)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Includes received LIC commissions & agency income minus agency expenses</p>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Net Agency Revenue</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {formatINR(financials.agencyProfitAndLoss.totalIncomePaise)}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Net Operating Expenses</span>
                    <span className="font-mono tabular-nums font-semibold text-rose-700">
                      {formatINR(financials.agencyProfitAndLoss.totalExpensePaise)}
                    </span>
                  </div>
                  <div className="py-3 flex justify-between text-base font-bold">
                    <span className="text-slate-900">Net Agency Profit</span>
                    <span
                      className={`font-mono tabular-nums ${
                        financials.agencyProfitAndLoss.netProfitPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatINR(financials.agencyProfitAndLoss.netProfitPaise)}
                    </span>
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Fiduciary Premium Collections (LIC Remittance)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Customer money collected on behalf of LIC — excluded from Agency P&L</p>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Total Premiums Collected</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatINR(financials.fiduciaryCustomerCollections.totalCollectedPaise)}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Remitted / Verified to LIC</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {formatINR(financials.fiduciaryCustomerCollections.remittedPaise)}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Pending Remittance Liability</span>
                    <span className="font-mono tabular-nums font-semibold text-amber-700">
                      {formatINR(financials.fiduciaryCustomerCollections.pendingRemittancePaise)}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* Due & Overdue Policies Report */}
            {dueReport && (
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Due & Overdue Premium Register ({dueReport.summary.totalDueCount} policies)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Overdue: {dueReport.summary.overdueCount} ({formatINR(dueReport.summary.overdueTotalPaise)}) · Upcoming: {formatINR(dueReport.summary.upcomingTotalPaise)}
                    </p>
                  </div>
                  <select
                    value={dueDays}
                    onChange={(e) => setDueDays(Number(e.target.value))}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={15}>Next 15 days</option>
                    <option value={30}>Next 30 days</option>
                    <option value={60}>Next 60 days</option>
                    <option value={90}>Next 90 days</option>
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Due Date</th>
                        <th className="py-2.5 px-4">Policy / Plan</th>
                        <th className="py-2.5 px-4">Customer / Phone</th>
                        <th className="py-2.5 px-4 text-right">Amount Due</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Remind</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {dueReport.items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            No policies due within the selected horizon.
                          </td>
                        </tr>
                      ) : (
                        dueReport.items.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-mono tabular-nums">{formatDate(r.next_due_date)}</td>
                            <td className="py-2.5 px-4">
                              <span className="font-mono font-semibold text-slate-900">{r.policy_number}</span> · {r.plan_name}
                            </td>
                            <td className="py-2.5 px-4">
                              {r.customer_name} · <span className="font-mono">{r.customer_phone}</span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                              {formatINR(r.total_premium_paise)}
                            </td>
                            <td className="py-2.5 px-4">
                              <StatusText status={r.is_overdue ? 'overdue' : 'upcoming'} label={r.is_overdue ? 'Overdue' : 'Due'} />
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setWaTarget({
                                    customerId: r.customer_id,
                                    policyId: r.id,
                                    template: r.is_overdue ? 'overdue' : 'premium_due',
                                    channel: 'whatsapp',
                                  })
                                }
                                title={`Send WhatsApp due notice to ${r.customer_name}`}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                                WA
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setWaTarget({
                                    customerId: r.customer_id,
                                    policyId: r.id,
                                    template: r.is_overdue ? 'overdue' : 'premium_due',
                                    channel: 'sms',
                                  })
                                }
                                title={`Send SMS due notice to ${r.customer_name}`}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                                SMS
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )
      )}

      <WhatsAppModal
        open={Boolean(waTarget)}
        onClose={() => setWaTarget(null)}
        customerId={waTarget?.customerId}
        initialChannel={waTarget?.channel || 'whatsapp'}
        initialPolicyId={waTarget?.policyId}
        initialTemplate={waTarget?.template}
      />
    </div>
  );
}
