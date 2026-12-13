import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, paiseToRupeesString, rupeesInputToPaise } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

const EMPTY_FORM = {
  fullName: '',
  fatherOrSpouseName: '',
  dob: '',
  gender: '',
  phone: '',
  altPhone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  panNumber: '',
  aadhaarLast4: '',
  occupation: '',
  annualIncomeRupees: '',
  kycStatus: 'pending',
  status: 'active',
  notes: '',
};

export function CustomersPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('customers:write');
  const canDelete = hasPermission('customers:delete');

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kycFilter, setKycFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [waTarget, setWaTarget] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/customers', {
        params: { search, status: statusFilter, kycStatus: kycFilter, page, limit: 15 },
      });
      setCustomers(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, kycFilter, page, showToast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({
      fullName: c.full_name || '',
      fatherOrSpouseName: c.father_or_spouse_name || '',
      dob: c.dob || '',
      gender: c.gender || '',
      phone: c.phone || '',
      altPhone: c.alt_phone || '',
      email: c.email || '',
      address: c.address || '',
      city: c.city || '',
      state: c.state || '',
      pincode: c.pincode || '',
      panNumber: c.pan_number || '',
      aadhaarLast4: c.aadhaar_last4 || '',
      occupation: c.occupation || '',
      annualIncomeRupees: c.annual_income_paise ? paiseToRupeesString(c.annual_income_paise) : '',
      kycStatus: c.kyc_status || 'pending',
      status: c.status || 'active',
      notes: c.notes || '',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        annualIncomePaise: rupeesInputToPaise(form.annualIncomeRupees),
      };
      delete payload.annualIncomeRupees;
      if (editingId) {
        await api.put(`/customers/${editingId}`, payload);
        showToast('Customer profile updated');
      } else {
        await api.post('/customers', payload);
        showToast('Customer added to agency directory');
      }
      setFormOpen(false);
      loadCustomers();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openProfile = async (id) => {
    try {
      const res = await api.get(`/customers/${id}`);
      setProfile(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/customers/${deleteTarget.id}`);
      showToast(`Deleted customer ${deleteTarget.full_name}`);
      setDeleteTarget(null);
      loadCustomers();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customers & Policyholders</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Maintain KYC details, contact profiles, and linked policy portfolios.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add Customer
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
            placeholder="Search by name, code, phone, email, or PAN..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={kycFilter}
          onChange={(e) => {
            setKycFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All KYC Status</option>
          <option value="verified">KYC Verified</option>
          <option value="pending">KYC Pending</option>
          <option value="rejected">KYC Rejected</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={6} />
        ) : customers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description="Add your first policyholder to start managing LIC policies and premium receipts."
            action={
              canWrite && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg"
                >
                  Add First Customer
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Code / Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Policies</th>
                  <th className="py-3 px-4 text-right">Active Sum Assured</th>
                  <th className="py-3 px-4">KYC / Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{c.full_name}</div>
                      <div className="font-mono text-xs text-slate-500">{c.customer_code}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs text-slate-800">{c.phone}</div>
                      <div className="text-xs text-slate-500">{c.email || c.city || '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                      {c.policy_count}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {formatINR(c.active_sum_assured_paise)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-xs">
                        <StatusText status={c.kyc_status} label={`KYC ${c.kyc_status}`} />
                        <span className="text-slate-300">·</span>
                        <StatusText status={c.status} />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: c.id,
                            policyId: 'all',
                            template: 'premium_due',
                            channel: 'whatsapp',
                          })
                        }
                        title="Send LIC due & policy details on WhatsApp"
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                        WA
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: c.id,
                            policyId: 'all',
                            template: 'premium_due',
                            channel: 'sms',
                          })
                        }
                        title="Send LIC due & policy details via SMS"
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        SMS
                      </button>
                      <button
                        type="button"
                        onClick={() => openProfile(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Profile
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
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

      {/* Create/Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Customer Profile' : 'Add New Customer'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Father / Spouse Name</label>
              <input
                value={form.fatherOrSpouseName}
                onChange={(e) => setForm({ ...form, fatherOrSpouseName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Primary Phone *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">PAN Number</label>
              <input
                value={form.panNumber}
                onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Aadhaar (Last 4 digits)</label>
              <input
                maxLength={4}
                value={form.aadhaarLast4}
                onChange={(e) => setForm({ ...form, aadhaarLast4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Occupation</label>
              <input
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Annual Income (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.annualIncomeRupees}
                onChange={(e) => setForm({ ...form, annualIncomeRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">KYC Status</label>
                <select
                  value={form.kycStatus}
                  onChange={(e) => setForm({ ...form, kycStatus: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile Modal */}
      <Modal
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile ? `${profile.customer.full_name} (${profile.customer.customer_code})` : ''}
        subtitle={profile ? `${profile.customer.phone} · ${profile.customer.email || 'No email'} · KYC ${profile.customer.kyc_status}` : ''}
        size="xl"
      >
        {profile && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Policies</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">
                  {profile.summary.activePolicyCount} / {profile.summary.policyCount}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Active Sum Assured</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">
                  {formatINR(profile.summary.activeSumAssuredPaise)}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Total Collected</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">
                  {formatINR(profile.summary.totalCollectedPaise)}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Open Claims / Loans</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">
                  {profile.summary.openClaimsCount} / {profile.summary.activeLoansCount}
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h4 className="text-xs font-semibold text-slate-700">Customer Policies ({profile.policies.length})</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setWaTarget({
                        customerId: profile.customer.id,
                        policyId: 'all',
                        template: 'premium_due',
                        channel: 'whatsapp',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                    WhatsApp Due
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWaTarget({
                        customerId: profile.customer.id,
                        policyId: 'all',
                        template: 'premium_due',
                        channel: 'sms',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    SMS Due
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWaTarget({
                        customerId: profile.customer.id,
                        policyId: 'all',
                        template: 'portfolio',
                        channel: 'whatsapp',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                    Full Portfolio
                  </button>
                </div>
              </div>
              {profile.policies.length === 0 ? (
                <p className="text-xs text-slate-500">No policies linked to this customer yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Policy No.</th>
                        <th className="py-2 px-3">Plan</th>
                        <th className="py-2 px-3 text-right">Sum Assured</th>
                        <th className="py-2 px-3">Next Due</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3 text-right">Remind</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profile.policies.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 font-mono font-semibold">{p.policy_number}</td>
                          <td className="py-2 px-3">{p.plan_name}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{formatINR(p.sum_assured_paise)}</td>
                          <td className="py-2 px-3 font-mono">{formatDate(p.next_due_date)}</td>
                          <td className="py-2 px-3"><StatusText status={p.status} /></td>
                          <td className="py-2 px-3 text-right whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() =>
                                setWaTarget({
                                  customerId: profile.customer.id,
                                  policyId: p.id,
                                  template: 'premium_due',
                                  channel: 'whatsapp',
                                })
                              }
                              title={`Send WhatsApp due reminder for policy ${p.policy_number}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                            >
                              <WhatsAppIcon className="w-3 h-3 text-[#16a34a]" />
                              WA
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setWaTarget({
                                  customerId: profile.customer.id,
                                  policyId: p.id,
                                  template: 'premium_due',
                                  channel: 'sms',
                                })
                              }
                              title={`Send SMS due reminder for policy ${p.policy_number}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                            >
                              <MessageSquareText className="w-3 h-3" />
                              SMS
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Recent Premium Transactions ({profile.collections.length})</h4>
              {profile.collections.length === 0 ? (
                <p className="text-xs text-slate-500">No premium receipts recorded for this customer yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Receipt</th>
                        <th className="py-2 px-3">Policy</th>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                        <th className="py-2 px-3">Remittance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profile.collections.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-mono font-semibold">{c.receipt_number}</td>
                          <td className="py-2 px-3 font-mono">{c.policy_number}</td>
                          <td className="py-2 px-3 font-mono">{formatDate(c.collection_date)}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{formatINR(c.total_amount_paise)}</td>
                          <td className="py-2 px-3"><StatusText status={c.status === 'reversed' ? 'reversed' : c.remittance_status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        danger
        title="Delete Customer"
        message={`Delete ${deleteTarget?.full_name}? Deletion is automatically blocked if the customer has any linked policies, receipts, claims, or loans.`}
        confirmLabel="Delete Customer"
      />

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
