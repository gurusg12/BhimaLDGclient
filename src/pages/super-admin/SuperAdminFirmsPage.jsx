import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, ShieldBan, CheckCircle, CreditCard } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, todayInputDate } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';

const INITIAL_FORM = {
  firmCode: '',
  firmName: '',
  agentName: '',
  agencyCode: '',
  branchCode: '',
  divisionName: '',
  email: '',
  phone: '',
  city: '',
  state: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
  planId: 1,
  subscriptionMonths: 12,
};

export function SuperAdminFirmsPage() {
  const { showToast } = useToast();
  const [firms, setFirms] = useState([]);
  const [plans, setPlans] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [detailModal, setDetailModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: 'active', reason: '' });

  const [subModal, setSubModal] = useState(null);
  const [subForm, setSubForm] = useState({
    planId: 1,
    status: 'active',
    startDate: todayInputDate(),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });

  const loadFirms = useCallback(async () => {
    setLoading(true);
    try {
      const [firmsRes, plansRes] = await Promise.all([
        api.get('/super-admin/firms', { params: { search, status: statusFilter, page, limit: 15 } }),
        api.get('/super-admin/plans'),
      ]);
      setFirms(firmsRes.data.data || []);
      setMeta(firmsRes.data.meta || null);
      setPlans(plansRes.data.data || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    loadFirms();
  }, [loadFirms]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/super-admin/firms', form);
      showToast(`Agency ${form.firmCode.toUpperCase()} registered with dedicated SQLite database`);
      setCreateOpen(false);
      setForm(INITIAL_FORM);
      loadFirms();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (firmId) => {
    try {
      const res = await api.get(`/super-admin/firms/${firmId}`);
      setDetailModal(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSaving(true);
    try {
      await api.patch(`/super-admin/firms/${statusModal.id}/status`, statusForm);
      showToast(`Firm ${statusModal.firm_code} status updated to ${statusForm.status}`);
      setStatusModal(null);
      loadFirms();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubscription = async (e) => {
    e.preventDefault();
    if (!subModal) return;
    setSaving(true);
    try {
      await api.post(`/super-admin/firms/${subModal.id}/subscription`, subForm);
      showToast(`Subscription updated for ${subModal.firm_code}`);
      setSubModal(null);
      loadFirms();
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
          <h2 className="text-xl font-bold text-slate-900">Agency Firms</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Provision new LIC agency tenants, manage activation status, and assign subscription plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Register Firm
        </button>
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
            placeholder="Search by firm code, agency name, agent, email, city..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="inactive">Inactive</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={7} rows={6} />
        ) : firms.length === 0 ? (
          <EmptyState
            title="No agency firms found"
            description="Adjust your search filter or register a new LIC agency firm."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Firm Code</th>
                  <th className="py-3 px-4">Agency & Agent</th>
                  <th className="py-3 px-4">Tenant DB</th>
                  <th className="py-3 px-4">Plan & Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {firms.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{f.firm_code}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{f.firm_name}</div>
                      <div className="text-xs text-slate-500">
                        {f.agent_name} · {f.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{f.db_filename}</td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-medium text-slate-900">{f.plan_name || '—'}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Until {formatDate(f.subscription_end)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={f.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openDetails(f.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSubModal(f);
                          setSubForm({
                            planId: f.plan_id || plans[0]?.id || 1,
                            status: f.subscription_status || 'active',
                            startDate: todayInputDate(),
                            endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
                            notes: '',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-md hover:bg-blue-50"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModal(f);
                          setStatusForm({
                            status: f.status === 'active' ? 'suspended' : 'active',
                            reason: f.status_reason || '',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        {f.status === 'active' ? <ShieldBan className="w-3.5 h-3.5 text-rose-600" /> : <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />}
                        Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Register Firm Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New LIC Agency Firm"
        subtitle="Creates a master firm entry, initializes an isolated SQLite database, and creates the initial Firm Admin user."
        size="lg"
      >
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Firm Code *</label>
              <input
                required
                value={form.firmCode}
                onChange={(e) => setForm({ ...form, firmCode: e.target.value.toUpperCase() })}
                placeholder="e.g. LIC002"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Agency Name *</label>
              <input
                required
                value={form.firmName}
                onChange={(e) => setForm({ ...form, firmName: e.target.value })}
                placeholder="e.g. Deshmukh Insurance Services"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Principal Agent Name *</label>
              <input
                required
                value={form.agentName}
                onChange={(e) => setForm({ ...form, agentName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Agency Official Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LIC Agency Code</label>
              <input
                value={form.agencyCode}
                onChange={(e) => setForm({ ...form, agencyCode: e.target.value })}
                placeholder="e.g. 04128-921"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LIC Branch Code</label>
              <input
                value={form.branchCode}
                onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
                placeholder="e.g. 91B"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-800 mb-3">Initial Firm Administrator Account</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Full Name *</label>
                <input
                  required
                  value={form.adminName}
                  onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Login Email *</label>
                <input
                  type="email"
                  required
                  value={form.adminEmail}
                  onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Initial Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subscription Plan</label>
              <select
                value={form.planId}
                onChange={(e) => setForm({ ...form, planId: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatINR(p.price_paise)}/{p.billing_cycle})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Initial Term (Months)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={form.subscriptionMonths}
                onChange={(e) => setForm({ ...form, subscriptionMonths: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
            >
              {saving ? 'Provisioning...' : 'Create Firm & Tenant DB'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Firm Details Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal ? `${detailModal.firm.firm_name} (${detailModal.firm.firm_code})` : ''}
        subtitle={detailModal ? `Tenant DB: ${detailModal.firm.db_filename} · Integrity: ${detailModal.usage.dbIntegrity}` : ''}
        size="lg"
      >
        {detailModal && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Users</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">{detailModal.usage.users}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Customers</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">{detailModal.usage.customers}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Policies</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">{detailModal.usage.policies}</div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Posted Receipts</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">{detailModal.usage.collections}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
              <div><span className="text-slate-500">Agent:</span> {detailModal.firm.agent_name}</div>
              <div><span className="text-slate-500">Status:</span> <StatusText status={detailModal.firm.status} /></div>
              <div><span className="text-slate-500">Agency Code:</span> <span className="font-mono">{detailModal.firm.agency_code || '—'}</span></div>
              <div><span className="text-slate-500">Branch:</span> <span className="font-mono">{detailModal.firm.branch_code || '—'}</span></div>
              <div><span className="text-slate-500">Email:</span> {detailModal.firm.email}</div>
              <div><span className="text-slate-500">Phone:</span> {detailModal.firm.phone || '—'}</div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Subscription History</h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Period</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailModal.subscriptions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-medium">{s.plan_name}</td>
                        <td className="py-2 px-3"><StatusText status={s.status} /></td>
                        <td className="py-2 px-3 font-mono">{formatDate(s.start_date)} → {formatDate(s.end_date)}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{formatINR(s.amount_paise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Firm Status Modal */}
      <Modal
        open={Boolean(statusModal)}
        onClose={() => setStatusModal(null)}
        title={`Update Status — ${statusModal?.firm_code || ''}`}
        size="sm"
      >
        <form onSubmit={handleStatusChange} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
            <select
              value={statusForm.status}
              onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended (blocks logins & API)</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending Verification</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason / Audit Note</label>
            <textarea
              rows={3}
              value={statusForm.reason}
              onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })}
              placeholder="Explain status change for audit log"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setStatusModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">
              {saving ? 'Updating...' : 'Update Status'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Subscription Modal */}
      <Modal
        open={Boolean(subModal)}
        onClose={() => setSubModal(null)}
        title={`Assign Subscription — ${subModal?.firm_code || ''}`}
        size="md"
      >
        <form onSubmit={handleAssignSubscription} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Plan</label>
              <select
                value={subForm.planId}
                onChange={(e) => setSubForm({ ...subForm, planId: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatINR(p.price_paise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subscription Status</label>
              <select
                value={subForm.status}
                onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="trial">Trial</option>
                <option value="past_due">Past Due</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={subForm.startDate}
                onChange={(e) => setSubForm({ ...subForm, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                required
                value={subForm.endDate}
                onChange={(e) => setSubForm({ ...subForm, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input
              value={subForm.notes}
              onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setSubModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">
              {saving ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
