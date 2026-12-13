import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, paiseToRupeesString, rupeesInputToPaise, todayInputDate } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';

export function ClaimsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('claims:write');

  const [items, setItems] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    policyId: '',
    claimType: 'maturity',
    intimationDate: todayInputDate(),
    claimAmountRupees: '',
    notes: '',
  });
  const [updateTarget, setUpdateTarget] = useState(null);
  const [updateForm, setUpdateForm] = useState({
    status: 'submitted',
    approvedAmountRupees: '',
    settlementDate: '',
    settlementReference: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, pRes] = await Promise.all([
        api.get('/claims', { params: { search, status: statusFilter, page, limit: 15 } }),
        api.get('/policies', { params: { limit: 100 } }),
      ]);
      setItems(cRes.data.data || []);
      setMeta(cRes.data.meta || null);
      setPolicies(pRes.data.data || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/claims', {
        policyId: Number(form.policyId),
        claimType: form.claimType,
        intimationDate: form.intimationDate,
        claimAmountPaise: rupeesInputToPaise(form.claimAmountRupees),
        notes: form.notes,
      });
      showToast('Claim intimated');
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;
    setSaving(true);
    try {
      await api.patch(`/claims/${updateTarget.id}`, {
        status: updateForm.status,
        approvedAmountPaise: updateForm.approvedAmountRupees ? rupeesInputToPaise(updateForm.approvedAmountRupees) : undefined,
        settlementDate: updateForm.settlementDate,
        settlementReference: updateForm.settlementReference,
        notes: updateForm.notes,
      });
      showToast(`Claim ${updateTarget.claim_number} updated`);
      setUpdateTarget(null);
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
          <h2 className="text-xl font-bold text-slate-900">Claims Servicing</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track maturity, death, survival benefit, and surrender claims through LIC settlement.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setForm({
                policyId: policies[0] ? String(policies[0].id) : '',
                claimType: 'maturity',
                intimationDate: todayInputDate(),
                claimAmountRupees: policies[0] ? paiseToRupeesString(policies[0].sum_assured_paise) : '',
                notes: '',
              });
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Intimate Claim
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search claim number, policy number, or customer..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          <option value="intimated">Intimated</option>
          <option value="documents_pending">Documents Pending</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="settled">Settled</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={5} />
        ) : items.length === 0 ? (
          <EmptyState title="No claims recorded" description="Intimate a policy claim when assisting a policyholder or nominee." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Claim / Date</th>
                  <th className="py-3 px-4">Policy / Customer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Claim / Approved</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((cl) => (
                  <tr key={cl.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs">
                      <div className="font-semibold text-slate-900">{cl.claim_number}</div>
                      <div className="text-slate-500">{formatDate(cl.intimation_date)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-xs text-slate-900">{cl.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">{cl.policy_number}</div>
                    </td>
                    <td className="py-3 px-4 text-xs capitalize text-slate-700">{cl.claim_type.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      <div className="text-slate-900">{formatINR(cl.claim_amount_paise)}</div>
                      {cl.approved_amount_paise > 0 && (
                        <div className="text-emerald-700">Appr: {formatINR(cl.approved_amount_paise)}</div>
                      )}
                    </td>
                    <td className="py-3 px-4"><StatusText status={cl.status} /></td>
                    <td className="py-3 px-4 text-right">
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setUpdateTarget(cl);
                            setUpdateForm({
                              status: cl.status,
                              approvedAmountRupees: cl.approved_amount_paise ? paiseToRupeesString(cl.approved_amount_paise) : paiseToRupeesString(cl.claim_amount_paise),
                              settlementDate: cl.settlement_date || '',
                              settlementReference: cl.settlement_reference || '',
                              notes: cl.notes || '',
                            });
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-md hover:bg-blue-50"
                        >
                          Update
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Intimate New Claim" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Policy *</label>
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Claim Type</label>
              <select
                value={form.claimType}
                onChange={(e) => setForm({ ...form, claimType: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="maturity">Maturity</option>
                <option value="survival_benefit">Survival Benefit</option>
                <option value="death">Death Claim</option>
                <option value="surrender">Surrender</option>
                <option value="critical_illness">Critical Illness</option>
                <option value="accidental">Accidental Benefit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Intimation Date</label>
              <input
                type="date"
                required
                value={form.intimationDate}
                onChange={(e) => setForm({ ...form, intimationDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Estimated Claim Amount (INR) *</label>
            <input
              type="number"
              step="0.01"
              required
              value={form.claimAmountRupees}
              onChange={(e) => setForm({ ...form, claimAmountRupees: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">Create Claim</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(updateTarget)} onClose={() => setUpdateTarget(null)} title={`Update Claim — ${updateTarget?.claim_number || ''}`} size="sm">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
            <select
              value={updateForm.status}
              onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="intimated">Intimated</option>
              <option value="documents_pending">Documents Pending</option>
              <option value="submitted">Submitted to LIC</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="settled">Settled</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Approved Amount (INR)</label>
            <input
              type="number"
              step="0.01"
              value={updateForm.approvedAmountRupees}
              onChange={(e) => setUpdateForm({ ...updateForm, approvedAmountRupees: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Settlement Date</label>
            <input
              type="date"
              value={updateForm.settlementDate}
              onChange={(e) => setUpdateForm({ ...updateForm, settlementDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Settlement Reference</label>
            <input
              value={updateForm.settlementReference}
              onChange={(e) => setUpdateForm({ ...updateForm, settlementReference: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setUpdateTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
