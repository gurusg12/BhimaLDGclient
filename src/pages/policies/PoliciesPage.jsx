import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, CheckCircle2, Pencil, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  formatBps,
  formatDate,
  formatDateTime,
  formatINR,
  getApiErrorMessage,
  paiseToRupeesString,
  rupeesInputToPaise,
  todayInputDate,
} from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

const INITIAL_POLICY = {
  customerId: '',
  policyNumber: '',
  planNumber: '',
  planName: '',
  planType: 'Endowment',
  sumAssuredRupees: '',
  premiumRupees: '',
  gstRupees: '0',
  premiumMode: 'yearly',
  commencementDate: todayInputDate(),
  nextDueDate: todayInputDate(),
  policyTermYears: 15,
  premiumPayingTermYears: 15,
  maturityDate: '',
  nomineeName: '',
  nomineeRelation: '',
  branchCode: '',
  firstYearCommissionPct: '25',
  renewalCommissionPct: '5',
  status: 'draft',
  notes: '',
};

export function PoliciesPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('policies:write');
  const canActivate = hasPermission('policies:activate');

  const [policies, setPolicies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_POLICY);
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: 'active', reason: '' });
  const [waTarget, setWaTarget] = useState(null);
  const todayIso = todayInputDate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        api.get('/policies', {
          params: { search, status: statusFilter, mode: modeFilter, page, limit: 15 },
        }),
        api.get('/customers', { params: { limit: 100 } }),
      ]);
      setPolicies(pRes.data.data || []);
      setMeta(pRes.data.meta || null);
      setCustomers(cRes.data.data || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, modeFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...INITIAL_POLICY, customerId: customers[0]?.id || '' });
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      customerId: p.customer_id,
      policyNumber: p.policy_number,
      planNumber: p.plan_number || '',
      planName: p.plan_name,
      planType: p.plan_type || 'Endowment',
      sumAssuredRupees: paiseToRupeesString(p.sum_assured_paise),
      premiumRupees: paiseToRupeesString(p.premium_amount_paise),
      gstRupees: paiseToRupeesString(p.gst_paise),
      premiumMode: p.premium_mode,
      commencementDate: p.commencement_date,
      nextDueDate: p.next_due_date || '',
      policyTermYears: p.policy_term_years,
      premiumPayingTermYears: p.premium_paying_term_years,
      maturityDate: p.maturity_date || '',
      nomineeName: p.nominee_name || '',
      nomineeRelation: p.nominee_relation || '',
      branchCode: p.branch_code || '',
      firstYearCommissionPct: (p.first_year_commission_bps / 100).toString(),
      renewalCommissionPct: (p.renewal_commission_bps / 100).toString(),
      status: p.status === 'active' ? 'active' : 'draft',
      notes: p.notes || '',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        customerId: Number(form.customerId),
        policyNumber: form.policyNumber,
        planNumber: form.planNumber,
        planName: form.planName,
        planType: form.planType,
        sumAssuredPaise: rupeesInputToPaise(form.sumAssuredRupees),
        premiumAmountPaise: rupeesInputToPaise(form.premiumRupees),
        gstPaise: rupeesInputToPaise(form.gstRupees),
        premiumMode: form.premiumMode,
        commencementDate: form.commencementDate,
        nextDueDate: form.nextDueDate,
        policyTermYears: Number(form.policyTermYears),
        premiumPayingTermYears: Number(form.premiumPayingTermYears),
        maturityDate: form.maturityDate,
        nomineeName: form.nomineeName,
        nomineeRelation: form.nomineeRelation,
        branchCode: form.branchCode,
        firstYearCommissionBps: Math.round(Number(form.firstYearCommissionPct || 0) * 100),
        renewalCommissionBps: Math.round(Number(form.renewalCommissionPct || 0) * 100),
        status: form.status,
        notes: form.notes,
      };

      if (editingId) {
        delete payload.customerId;
        delete payload.status;
        await api.put(`/policies/${editingId}`, payload);
        showToast('Policy updated');
      } else {
        await api.post('/policies', payload);
        showToast('Policy created');
      }
      setFormOpen(false);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (p) => {
    try {
      await api.post(`/policies/${p.id}/activate`);
      showToast(`Policy ${p.policy_number} activated`);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusTarget) return;
    setSaving(true);
    try {
      await api.patch(`/policies/${statusTarget.id}/status`, statusForm);
      showToast(`Policy ${statusTarget.policy_number} status updated`);
      setStatusTarget(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/policies/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">LIC Policies</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track policy issuance, activation, premium modes, due schedules, and maturities.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            New Policy
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by policy number, plan name, customer, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="lapsed">Lapsed</option>
          <option value="paid_up">Paid Up</option>
          <option value="matured">Matured</option>
          <option value="surrendered">Surrendered</option>
          <option value="claim_settled">Claim Settled</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={modeFilter}
          onChange={(e) => {
            setModeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Modes</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="half_yearly">Half-Yearly</option>
          <option value="yearly">Yearly</option>
          <option value="single">Single</option>
        </select>
      </div>

      {/* Policies Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={7} rows={6} />
        ) : policies.length === 0 ? (
          <EmptyState
            title="No policies found"
            description="Create a customer first, then register their LIC policies here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Policy / Plan</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 text-right">Sum Assured</th>
                  <th className="py-3 px-4 text-right">Premium / Mode</th>
                  <th className="py-3 px-4">Next Due / Maturity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {policies.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-slate-900">{p.policy_number}</div>
                      <div className="text-xs text-slate-500">
                        {p.plan_number ? `Plan ${p.plan_number} · ` : ''}
                        {p.plan_name}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 text-xs">{p.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">{p.customer_phone}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {formatINR(p.sum_assured_paise)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="font-mono text-xs tabular-nums font-medium text-slate-900">
                        {formatINR(p.total_premium_paise)}
                      </div>
                      <div className="text-xs text-slate-500 capitalize">{p.premium_mode.replace('_', ' ')}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      <div className="text-slate-900">{formatDate(p.next_due_date)}</div>
                      <div className="text-slate-400">Mat: {formatDate(p.maturity_date)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={p.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: p.customer_id,
                            policyId: p.id,
                            template: p.next_due_date && p.next_due_date < todayIso ? 'overdue' : 'premium_due',
                            channel: 'whatsapp',
                          })
                        }
                        title={`Send LIC due reminder on WhatsApp to ${p.customer_name}`}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                        WA
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: p.customer_id,
                            policyId: p.id,
                            template: p.next_due_date && p.next_due_date < todayIso ? 'overdue' : 'premium_due',
                            channel: 'sms',
                          })
                        }
                        title={`Send LIC due reminder via SMS to ${p.customer_name}`}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        SMS
                      </button>
                      {canActivate && (p.status === 'draft' || p.status === 'lapsed') && (
                        <button
                          type="button"
                          onClick={() => handleActivate(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-300 rounded-md hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Activate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openDetail(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      {canActivate && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusTarget(p);
                            setStatusForm({ status: p.status, reason: '' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          Status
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

      {/* Create/Edit Policy Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Policy Terms' : 'Create New LIC Policy'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!editingId && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Policyholder (Customer) *</label>
                <select
                  required
                  value={form.customerId}
                  onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customer_code} — {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Policy Number *</label>
              <input
                required
                value={form.policyNumber}
                onChange={(e) => setForm({ ...form, policyNumber: e.target.value })}
                placeholder="e.g. 904531120"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LIC Plan Table No.</label>
              <input
                value={form.planNumber}
                onChange={(e) => setForm({ ...form, planNumber: e.target.value })}
                placeholder="e.g. 914 / 936 / 945"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Plan Name *</label>
              <input
                required
                value={form.planName}
                onChange={(e) => setForm({ ...form, planName: e.target.value })}
                placeholder="e.g. LIC Jeevan Labh"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Plan Category</label>
              <select
                value={form.planType}
                onChange={(e) => setForm({ ...form, planType: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Endowment">Endowment</option>
                <option value="Money Back">Money Back</option>
                <option value="Whole Life">Whole Life</option>
                <option value="Term Assurance">Term Assurance</option>
                <option value="Pension / Annuity">Pension / Annuity</option>
                <option value="Children Plan">Children Plan</option>
                <option value="ULIP">ULIP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sum Assured (INR) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.sumAssuredRupees}
                onChange={(e) => setForm({ ...form, sumAssuredRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Base Premium (INR) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.premiumRupees}
                onChange={(e) => setForm({ ...form, premiumRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GST (INR)</label>
              <input
                type="number"
                step="0.01"
                value={form.gstRupees}
                onChange={(e) => setForm({ ...form, gstRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premium Frequency</label>
              <select
                value={form.premiumMode}
                onChange={(e) => setForm({ ...form, premiumMode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half_yearly">Half-Yearly</option>
                <option value="yearly">Yearly</option>
                <option value="single">Single Premium</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Commencement Date *</label>
              <input
                type="date"
                required
                value={form.commencementDate}
                onChange={(e) => setForm({ ...form, commencementDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Next Due Date</label>
              <input
                type="date"
                value={form.nextDueDate}
                onChange={(e) => setForm({ ...form, nextDueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Term (Yrs)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.policyTermYears}
                  onChange={(e) => setForm({ ...form, policyTermYears: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">PPT (Yrs)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.premiumPayingTermYears}
                  onChange={(e) => setForm({ ...form, premiumPayingTermYears: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Maturity Date (auto if blank)</label>
              <input
                type="date"
                value={form.maturityDate}
                onChange={(e) => setForm({ ...form, maturityDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">First-Year Comm (%)</label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={100}
                value={form.firstYearCommissionPct}
                onChange={(e) => setForm({ ...form, firstYearCommissionPct: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Renewal Comm (%)</label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={100}
                value={form.renewalCommissionPct}
                onChange={(e) => setForm({ ...form, renewalCommissionPct: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nominee Name</label>
              <input
                value={form.nomineeName}
                onChange={(e) => setForm({ ...form, nomineeName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nominee Relation</label>
              <input
                value={form.nomineeRelation}
                onChange={(e) => setForm({ ...form, nomineeRelation: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            {!editingId && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Initial Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="draft">Draft (activate after verification)</option>
                  <option value="active">Active immediately</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-3 flex justify-end gap-3">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50">
              {saving ? 'Saving...' : editingId ? 'Save Policy' : 'Create Policy'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Policy Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Policy ${detail.policy.policy_number} — ${detail.policy.plan_name}` : ''}
        subtitle={detail ? `Holder: ${detail.policy.customer_name} · Comm Rates: ${formatBps(detail.policy.first_year_commission_bps)} FY / ${formatBps(detail.policy.renewal_commission_bps)} Renewal` : ''}
        size="xl"
      >
        {detail && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Sum Assured</div>
                <div className="text-base font-bold font-mono tabular-nums mt-1">{formatINR(detail.policy.sum_assured_paise)}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Total Premium</div>
                <div className="text-base font-bold font-mono tabular-nums mt-1">{formatINR(detail.policy.total_premium_paise)}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Next Due</div>
                <div className="text-base font-bold font-mono tabular-nums mt-1">{formatDate(detail.policy.next_due_date)}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Maturity</div>
                <div className="text-base font-bold font-mono tabular-nums mt-1">{formatDate(detail.policy.maturity_date)}</div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setWaTarget({
                    customerId: detail.policy.customer_id,
                    policyId: detail.policy.id,
                    template:
                      detail.policy.next_due_date && detail.policy.next_due_date < todayIso
                        ? 'overdue'
                        : 'premium_due',
                    channel: 'whatsapp',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg"
              >
                <WhatsAppIcon className="w-3.5 h-3.5" />
                Send on WhatsApp
              </button>
              <button
                type="button"
                onClick={() =>
                  setWaTarget({
                    customerId: detail.policy.customer_id,
                    policyId: detail.policy.id,
                    template:
                      detail.policy.next_due_date && detail.policy.next_due_date < todayIso
                        ? 'overdue'
                        : 'premium_due',
                    channel: 'sms',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                Send SMS
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Policy Lifecycle History ({detail.history.length})</h4>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {detail.history.map((h) => (
                  <div key={h.id} className="px-3.5 py-2.5 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-slate-800">{h.event_type}</span>
                      <p className="text-slate-600 mt-0.5">{h.summary}</p>
                    </div>
                    <span className="font-mono text-slate-400 whitespace-nowrap">{formatDateTime(h.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Change Status Modal */}
      <Modal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title={`Change Policy Status — ${statusTarget?.policy_number || ''}`}
        size="sm"
      >
        <form onSubmit={handleStatusSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New Status</label>
            <select
              value={statusForm.status}
              onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="lapsed">Lapsed</option>
              <option value="paid_up">Paid Up</option>
              <option value="matured">Matured</option>
              <option value="surrendered">Surrendered</option>
              <option value="claim_settled">Claim Settled</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason / Note</label>
            <input
              value={statusForm.reason}
              onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setStatusTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">
              Update Status
            </button>
          </div>
        </form>
      </Modal>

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
