import { useCallback, useEffect, useState } from 'react';
import { Plus, IndianRupee, Eye } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatBps, formatDate, formatINR, getApiErrorMessage, rupeesInputToPaise, todayInputDate } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';

export function LoansPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('loans:write');

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    policyId: '',
    loanDate: todayInputDate(),
    principalRupees: '',
    interestPct: '9.5',
    notes: '',
  });

  const [repayTarget, setRepayTarget] = useState(null);
  const [repayForm, setRepayForm] = useState({
    repaymentDate: todayInputDate(),
    principalRupees: '',
    interestRupees: '0',
    paymentMode: 'upi',
    paymentReference: '',
  });
  const [historyModal, setHistoryModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, pRes] = await Promise.all([
        api.get('/loans', { params: { page, limit: 15 } }),
        api.get('/policies', { params: { limit: 100 } }),
      ]);
      setItems(lRes.data.data?.items || []);
      setSummary(lRes.data.data?.summary || null);
      setMeta(lRes.data.meta || null);
      setPolicies((pRes.data.data || []).filter((p) => ['active', 'paid_up'].includes(p.status)));
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/loans', {
        policyId: Number(form.policyId),
        loanDate: form.loanDate,
        principalPaise: rupeesInputToPaise(form.principalRupees),
        annualInterestRateBps: Math.round(Number(form.interestPct || 9.5) * 100),
        notes: form.notes,
      });
      showToast('Policy loan recorded');
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRepay = async (e) => {
    e.preventDefault();
    if (!repayTarget) return;
    setSaving(true);
    try {
      await api.post(`/loans/${repayTarget.id}/repayments`, {
        repaymentDate: repayForm.repaymentDate,
        principalPaidPaise: rupeesInputToPaise(repayForm.principalRupees),
        interestPaidPaise: rupeesInputToPaise(repayForm.interestRupees),
        paymentMode: repayForm.paymentMode,
        paymentReference: repayForm.paymentReference,
      });
      showToast('Repayment posted');
      setRepayTarget(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (id) => {
    try {
      const res = await api.get(`/loans/${id}/repayments`);
      setHistoryModal(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Policy Loans & Repayments</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track LIC policy loans, interest rates, principal repayments, and closure status.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setForm({
                policyId: policies[0] ? String(policies[0].id) : '',
                loanDate: todayInputDate(),
                principalRupees: '',
                interestPct: '9.5',
                notes: '',
              });
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Record Loan
          </button>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Principal Disbursed</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">{formatINR(summary.totalPrincipalPaise)}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Repaid</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">{formatINR(summary.totalRepaidPaise)}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Active Outstanding Principal</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">{formatINR(summary.activeOutstandingPaise)}</div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={5} />
        ) : items.length === 0 ? (
          <EmptyState title="No policy loans recorded" description="Record loans availed against eligible LIC policies." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Loan No. / Date</th>
                  <th className="py-3 px-4">Policy / Holder</th>
                  <th className="py-3 px-4 text-right">Principal / Rate</th>
                  <th className="py-3 px-4 text-right">Outstanding</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs">
                      <div className="font-semibold text-slate-900">{l.loan_number}</div>
                      <div className="text-slate-500">{formatDate(l.loan_date)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-xs text-slate-900">{l.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">{l.policy_number}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      <div>{formatINR(l.principal_paise)}</div>
                      <div className="text-slate-500">{formatBps(l.annual_interest_rate_bps)} p.a.</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold text-amber-700">
                      {formatINR(l.outstanding_paise)}
                    </td>
                    <td className="py-3 px-4"><StatusText status={l.status} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openHistory(l.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        History
                      </button>
                      {canWrite && l.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRepayTarget(l);
                            setRepayForm({
                              repaymentDate: todayInputDate(),
                              principalRupees: '',
                              interestRupees: '0',
                              paymentMode: 'upi',
                              paymentReference: '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-300 rounded-md hover:bg-emerald-50"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          Repay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Record Policy Loan" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Active / Paid-Up Policy *</label>
            <select
              required
              value={form.policyId}
              onChange={(e) => setForm({ ...form, policyId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Select policy...</option>
              {policies.map((p) => (
                <option key={p.id} value={p.id}>{p.policy_number} — {p.customer_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loan Date</label>
              <input type="date" required value={form.loanDate} onChange={(e) => setForm({ ...form, loanDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Principal (INR)</label>
              <input type="number" step="0.01" required value={form.principalRupees} onChange={(e) => setForm({ ...form, principalRupees: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Interest (% p.a.)</label>
              <input type="number" step="0.05" value={form.interestPct} onChange={(e) => setForm({ ...form, interestPct: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">Save Loan</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(repayTarget)} onClose={() => setRepayTarget(null)} title={`Record Repayment — ${repayTarget?.loan_number || ''}`} subtitle={repayTarget ? `Outstanding principal: ${formatINR(repayTarget.outstanding_paise)}` : ''} size="sm">
        <form onSubmit={handleRepay} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Repayment Date</label>
            <input type="date" required value={repayForm.repaymentDate} onChange={(e) => setRepayForm({ ...repayForm, repaymentDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Principal Paid (INR)</label>
              <input type="number" step="0.01" min="0" value={repayForm.principalRupees} onChange={(e) => setRepayForm({ ...repayForm, principalRupees: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Interest Paid (INR)</label>
              <input type="number" step="0.01" min="0" value={repayForm.interestRupees} onChange={(e) => setRepayForm({ ...repayForm, interestRupees: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
              <select value={repayForm.paymentMode} onChange={(e) => setRepayForm({ ...repayForm, paymentMode: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="upi">UPI</option>
                <option value="neft">NEFT</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reference</label>
              <input value={repayForm.paymentReference} onChange={(e) => setRepayForm({ ...repayForm, paymentReference: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRepayTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg disabled:opacity-50">Post Repayment</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(historyModal)} onClose={() => setHistoryModal(null)} title={`Repayment Schedule — ${historyModal?.loan?.loan_number || ''}`} size="md">
        {historyModal && (
          historyModal.repayments.length === 0 ? (
            <p className="text-sm text-slate-500">No repayments recorded for this loan yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">Receipt</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3 text-right">Principal</th>
                  <th className="py-2 px-3 text-right">Interest</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {historyModal.repayments.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-semibold">{r.receipt_number}</td>
                    <td className="py-2 px-3">{formatDate(r.repayment_date)}</td>
                    <td className="py-2 px-3 text-right">{formatINR(r.principal_paid_paise)}</td>
                    <td className="py-2 px-3 text-right">{formatINR(r.interest_paid_paise)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatINR(r.total_paid_paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </Modal>
    </div>
  );
}
