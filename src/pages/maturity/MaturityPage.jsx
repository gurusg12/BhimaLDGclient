import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, paiseToRupeesString, rupeesInputToPaise } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

export function MaturityPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('maturity:write');

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({
    estimatedBonusRupees: '0',
    status: 'upcoming',
    settledAmountRupees: '',
    settledDate: '',
    payoutReference: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [waTarget, setWaTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/maturity', { params: { page, limit: 15 } });
      setItems(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    try {
      const res = await api.post('/maturity/sync');
      showToast(res.data.message);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await api.patch(`/maturity/${editTarget.id}`, {
        estimatedBonusPaise: rupeesInputToPaise(form.estimatedBonusRupees),
        status: form.status,
        settledAmountPaise: form.settledAmountRupees ? rupeesInputToPaise(form.settledAmountRupees) : undefined,
        settledDate: form.settledDate,
        payoutReference: form.payoutReference,
        notes: form.notes,
      });
      showToast('Maturity record updated');
      setEditTarget(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Maturity Tracker</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track policy maturity dates, agent-entered bonus estimates, discharge paperwork, and payouts.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={handleSync}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <RefreshCw className="w-4 h-4" />
            Sync Active Policies
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={5} />
        ) : items.length === 0 ? (
          <EmptyState title="No maturity records tracked" description="Click Sync Active Policies to import maturity schedules from active LIC policies." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Maturity Date</th>
                  <th className="py-3 px-4">Policy / Holder</th>
                  <th className="py-3 px-4 text-right">Sum Assured</th>
                  <th className="py-3 px-4 text-right">Est. Bonus</th>
                  <th className="py-3 px-4 text-right">Total Expected</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{formatDate(m.maturity_date)}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-xs text-slate-900">{m.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">{m.policy_number} · {m.plan_name}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatINR(m.expected_sum_paise)}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">{formatINR(m.estimated_bonus_paise)}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900">{formatINR(m.total_expected_paise)}</td>
                    <td className="py-3 px-4"><StatusText status={m.status} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: m.customer_id,
                            policyId: m.policy_id,
                            maturityId: m.id,
                            channel: 'whatsapp',
                          })
                        }
                        title={`Send maturity intimation on WhatsApp to ${m.customer_name}`}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                        WA
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: m.customer_id,
                            policyId: m.policy_id,
                            maturityId: m.id,
                            channel: 'sms',
                          })
                        }
                        title={`Send maturity intimation via SMS to ${m.customer_name}`}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        SMS
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditTarget(m);
                            setForm({
                              estimatedBonusRupees: paiseToRupeesString(m.estimated_bonus_paise),
                              status: m.status,
                              settledAmountRupees: m.settled_amount_paise ? paiseToRupeesString(m.settled_amount_paise) : '',
                              settledDate: m.settled_date || '',
                              payoutReference: m.payout_reference || '',
                              notes: m.notes || '',
                            });
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-md hover:bg-blue-50"
                        >
                          Manage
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

      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={`Maturity Servicing — Policy ${editTarget?.policy_number || ''}`} size="sm">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Estimated Bonus (INR — configurable assumption)</label>
            <input type="number" step="0.01" min="0" value={form.estimatedBonusRupees} onChange={(e) => setForm({ ...form, estimatedBonusRupees: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="upcoming">Upcoming</option>
              <option value="documents_requested">Discharge Form Requested</option>
              <option value="submitted">Submitted to LIC</option>
              <option value="settled">Settled</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Settled Payout (INR)</label>
            <input type="number" step="0.01" min="0" value={form.settledAmountRupees} onChange={(e) => setForm({ ...form, settledAmountRupees: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Settled Date</label>
            <input type="date" value={form.settledDate} onChange={(e) => setForm({ ...form, settledDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">Save</button>
          </div>
        </form>
      </Modal>

      <WhatsAppModal
        open={Boolean(waTarget)}
        onClose={() => setWaTarget(null)}
        customerId={waTarget?.customerId}
        initialChannel={waTarget?.channel || 'whatsapp'}
        initialPolicyId={waTarget?.policyId}
        initialMaturityId={waTarget?.maturityId}
        initialTemplate="maturity"
      />
    </div>
  );
}
