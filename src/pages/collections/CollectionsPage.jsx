import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Printer, Send, RotateCcw, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  formatDate,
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

export function CollectionsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('collections:write');
  const canRemit = hasPermission('collections:remit');

  const [collections, setCollections] = useState([]);
  const [aggregates, setAggregates] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [remitFilter, setRemitFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    policyId: '',
    receiptNumber: '',
    dueDate: todayInputDate(),
    collectionDate: todayInputDate(),
    premiumRupees: '',
    lateFeeRupees: '0',
    gstRupees: '0',
    paymentMode: 'upi',
    paymentReference: '',
    isFirstYear: false,
    notes: '',
  });

  const [receiptModal, setReceiptModal] = useState(null);
  const [remitModal, setRemitModal] = useState(null);
  const [remitForm, setRemitForm] = useState({
    remittanceStatus: 'remitted',
    remittedDate: todayInputDate(),
    remittanceReference: '',
  });

  const [reverseModal, setReverseModal] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [waTarget, setWaTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [colRes, polRes] = await Promise.all([
        api.get('/collections', {
          params: { search, remittanceStatus: remitFilter, page, limit: 15 },
        }),
        api.get('/policies', { params: { limit: 100 } }),
      ]);
      setCollections(colRes.data.data?.items || []);
      setAggregates(colRes.data.data?.aggregates || null);
      setMeta(colRes.data.meta || null);
      setPolicies((polRes.data.data || []).filter((p) => ['active', 'lapsed'].includes(p.status)));
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, remitFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePolicySelect = (policyId) => {
    const pol = policies.find((p) => String(p.id) === String(policyId));
    if (!pol) {
      setForm((f) => ({ ...f, policyId }));
      return;
    }
    setForm((f) => ({
      ...f,
      policyId: String(pol.id),
      dueDate: pol.next_due_date || todayInputDate(),
      premiumRupees: paiseToRupeesString(pol.premium_amount_paise),
      gstRupees: paiseToRupeesString(pol.gst_paise),
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        policyId: Number(form.policyId),
        receiptNumber: form.receiptNumber.trim() || undefined,
        dueDate: form.dueDate,
        collectionDate: form.collectionDate,
        premiumPaise: rupeesInputToPaise(form.premiumRupees),
        lateFeePaise: rupeesInputToPaise(form.lateFeeRupees),
        gstPaise: rupeesInputToPaise(form.gstRupees),
        paymentMode: form.paymentMode,
        paymentReference: form.paymentReference,
        isFirstYear: form.isFirstYear,
        notes: form.notes,
      };
      const res = await api.post('/collections', payload);
      showToast(`Receipt ${res.data.data.receipt_number} generated. Expected commission logged.`);
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openReceipt = async (id) => {
    try {
      const res = await api.get(`/collections/${id}/receipt`);
      setReceiptModal(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRemitSubmit = async (e) => {
    e.preventDefault();
    if (!remitModal) return;
    setSaving(true);
    try {
      await api.patch(`/collections/${remitModal.id}/remit`, remitForm);
      showToast(`Remittance status updated for ${remitModal.receipt_number}`);
      setRemitModal(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReverseSubmit = async (e) => {
    e.preventDefault();
    if (!reverseModal) return;
    setSaving(true);
    try {
      await api.post(`/collections/${reverseModal.id}/reverse`, { reason: reverseReason });
      showToast(`Receipt ${reverseModal.receipt_number} reversed`);
      setReverseModal(null);
      setReverseReason('');
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewTotalPaise =
    rupeesInputToPaise(form.premiumRupees) +
    rupeesInputToPaise(form.lateFeeRupees) +
    rupeesInputToPaise(form.gstRupees);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Premium Collections & Receipts</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Fiduciary customer premium receipts held for LIC remittance — kept strictly separate from agency revenue.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              const first = policies[0];
              setForm({
                policyId: first ? String(first.id) : '',
                receiptNumber: '',
                dueDate: first?.next_due_date || todayInputDate(),
                collectionDate: todayInputDate(),
                premiumRupees: first ? paiseToRupeesString(first.premium_amount_paise) : '',
                lateFeeRupees: '0',
                gstRupees: first ? paiseToRupeesString(first.gst_paise) : '0',
                paymentMode: 'upi',
                paymentReference: '',
                isFirstYear: false,
                notes: '',
              });
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Record Collection
          </button>
        )}
      </div>

      {/* Fiduciary Summary Strip */}
      {aggregates && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Posted Collections</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatINR(aggregates.totalPostedPaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Pending Remittance to LIC</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
              {formatINR(aggregates.pendingRemittancePaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Remitted / Verified with LIC</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
              {formatINR(aggregates.remittedPaise)}
            </div>
          </div>
        </div>
      )}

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
            placeholder="Search by receipt number, policy number, customer, or payment ref..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={remitFilter}
          onChange={(e) => {
            setRemitFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Remittance States</option>
          <option value="pending">Pending Remittance</option>
          <option value="remitted">Remitted to LIC</option>
          <option value="verified">Verified</option>
          <option value="reversed">Reversed</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={7} rows={6} />
        ) : collections.length === 0 ? (
          <EmptyState
            title="No premium collections recorded"
            description="Record customer premium collections against active policies to generate receipts and track LIC remittances."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Receipt / Date</th>
                  <th className="py-3 px-4">Policy / Customer</th>
                  <th className="py-3 px-4">Mode / Ref</th>
                  <th className="py-3 px-4 text-right">Total Collected</th>
                  <th className="py-3 px-4">Remittance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {collections.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-slate-900">{c.receipt_number}</div>
                      <div className="font-mono text-xs text-slate-500">{formatDate(c.collection_date)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 text-xs">{c.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {c.policy_number} · Due {formatDate(c.due_date)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs uppercase font-medium text-slate-700">{c.payment_mode}</div>
                      <div className="font-mono text-xs text-slate-500">{c.payment_reference || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="font-mono text-xs tabular-nums font-semibold text-slate-900">
                        {formatINR(c.total_amount_paise)}
                      </div>
                      {c.late_fee_paise > 0 && (
                        <div className="font-mono text-[11px] text-amber-700">
                          Incl. late fee {formatINR(c.late_fee_paise)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={c.status === 'reversed' ? 'reversed' : c.remittance_status} />
                      {c.remittance_reference && (
                        <div className="font-mono text-[11px] text-slate-500">{c.remittance_reference}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      {c.status === 'posted' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setWaTarget({
                                customerId: c.customer_id,
                                policyId: c.policy_id,
                                receiptId: c.id,
                                channel: 'whatsapp',
                              })
                            }
                            title={`Send receipt ${c.receipt_number} on WhatsApp`}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                            WA
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWaTarget({
                                customerId: c.customer_id,
                                policyId: c.policy_id,
                                receiptId: c.id,
                                channel: 'sms',
                              })
                            }
                            title={`Send receipt ${c.receipt_number} via SMS`}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                          >
                            <MessageSquareText className="w-3.5 h-3.5" />
                            SMS
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openReceipt(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                      {canRemit && c.status === 'posted' && c.remittance_status !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemitModal(c);
                            setRemitForm({
                              remittanceStatus: c.remittance_status === 'pending' ? 'remitted' : 'verified',
                              remittedDate: c.remitted_date || todayInputDate(),
                              remittanceReference: c.remittance_reference || '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-md hover:bg-blue-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Remit
                        </button>
                      )}
                      {canWrite && c.status === 'posted' && (
                        <button
                          type="button"
                          onClick={() => setReverseModal(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reverse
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

      {/* Record Collection Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Premium Collection"
        subtitle="Advances the policy's next due date and calculates expected LIC commission automatically."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Active / Lapsed Policy *</label>
              <select
                required
                value={form.policyId}
                onChange={(e) => handlePolicySelect(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Select policy...</option>
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.policy_number} — {p.customer_name} ({p.plan_name}, Due {formatDate(p.next_due_date)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Collection Date *</label>
              <input
                type="date"
                required
                value={form.collectionDate}
                onChange={(e) => setForm({ ...form, collectionDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premium Due Date *</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Late Fee / Interest (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.lateFeeRupees}
                onChange={(e) => setForm({ ...form, lateFeeRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GST (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.gstRupees}
                onChange={(e) => setForm({ ...form, gstRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Payment Mode</label>
              <select
                value={form.paymentMode}
                onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="neft">NEFT / IMPS</option>
                <option value="cheque">Cheque</option>
                <option value="card">Card</option>
                <option value="nach">NACH / Auto-Debit</option>
                <option value="online">LIC Online Portal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Payment Reference / UTR</label>
              <input
                value={form.paymentReference}
                onChange={(e) => setForm({ ...form, paymentReference: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Custom Receipt No. (auto if blank)</label>
              <input
                value={form.receiptNumber}
                onChange={(e) => setForm({ ...form, receiptNumber: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isFirstYear}
              onChange={(e) => setForm({ ...form, isFirstYear: e.target.checked })}
              className="rounded border-slate-300"
            />
            Apply First-Year Commission rate (otherwise Renewal rate applies)
          </label>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Total Receipt Payable</span>
            <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {formatINR(previewTotalPaise)}
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50">
              {saving ? 'Recording...' : 'Issue Receipt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Official Receipt Modal */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Premium Collection Receipt"
        size="md"
      >
        {receiptModal && (
          <div className="space-y-5">
            <div id="printable-receipt" className="border border-slate-300 rounded-lg p-6 bg-white space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <div className="text-base font-bold text-slate-900">{receiptModal.firm.firmName}</div>
                  <div className="text-xs text-slate-600">
                    Agent: {receiptModal.firm.agentName}
                    {receiptModal.firm.agencyCode ? ` · Code: ${receiptModal.firm.agencyCode}` : ''}
                  </div>
                  <div className="text-xs text-slate-500">
                    {[receiptModal.firm.address, receiptModal.firm.city, receiptModal.firm.phone].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-500">RECEIPT NO.</div>
                  <div className="font-mono text-sm font-bold text-slate-900">{receiptModal.receipt.receipt_number}</div>
                  <div className="font-mono text-xs text-slate-500">{formatDate(receiptModal.receipt.collection_date)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Policyholder</div>
                  <div className="font-semibold text-slate-900">{receiptModal.receipt.customer_name}</div>
                  <div className="font-mono text-slate-600">{receiptModal.receipt.customer_phone}</div>
                </div>
                <div>
                  <div className="text-slate-500">Policy Details</div>
                  <div className="font-mono font-semibold text-slate-900">{receiptModal.receipt.policy_number}</div>
                  <div className="text-slate-600">{receiptModal.receipt.plan_name}</div>
                </div>
              </div>

              <table className="w-full text-xs border-t border-b border-slate-200">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 text-slate-600">Base Premium (Due {formatDate(receiptModal.receipt.due_date)})</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(receiptModal.receipt.premium_paise)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">Late Fee / Interest</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(receiptModal.receipt.late_fee_paise)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">GST</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(receiptModal.receipt.gst_paise)}</td>
                  </tr>
                  <tr className="font-bold text-slate-900 bg-slate-50">
                    <td className="py-2.5 px-2">Total Amount Received</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatINR(receiptModal.receipt.total_amount_paise)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Mode: <strong className="uppercase text-slate-800">{receiptModal.receipt.payment_mode}</strong>
                  {receiptModal.receipt.payment_reference ? ` · Ref: ${receiptModal.receipt.payment_reference}` : ''}
                </span>
                <span>Collected by: {receiptModal.receipt.collector_name || 'Staff'}</span>
              </div>
              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                Agency acknowledgement receipt for LIC premium collection. Official LIC premium receipt is issued upon remittance.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setReceiptModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  setWaTarget({
                    customerId: receiptModal.receipt.customer_id,
                    policyId: receiptModal.receipt.policy_id,
                    receiptId: receiptModal.receipt.id,
                    channel: 'whatsapp',
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg"
              >
                <WhatsAppIcon className="w-4 h-4" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() =>
                  setWaTarget({
                    customerId: receiptModal.receipt.customer_id,
                    policyId: receiptModal.receipt.policy_id,
                    receiptId: receiptModal.receipt.id,
                    channel: 'sms',
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                <MessageSquareText className="w-4 h-4" />
                SMS
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Remittance Modal */}
      <Modal
        open={Boolean(remitModal)}
        onClose={() => setRemitModal(null)}
        title={`Update LIC Remittance — ${remitModal?.receipt_number || ''}`}
        size="sm"
      >
        <form onSubmit={handleRemitSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Remittance Status</label>
            <select
              value={remitForm.remittanceStatus}
              onChange={(e) => setRemitForm({ ...remitForm, remittanceStatus: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="pending">Pending</option>
              <option value="remitted">Remitted to LIC</option>
              <option value="verified">Verified against LIC Receipt</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Remittance Date</label>
            <input
              type="date"
              value={remitForm.remittedDate}
              onChange={(e) => setRemitForm({ ...remitForm, remittedDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">LIC Branch / Portal Reference</label>
            <input
              value={remitForm.remittanceReference}
              onChange={(e) => setRemitForm({ ...remitForm, remittanceReference: e.target.value })}
              placeholder="e.g. LIC-BR91-7845"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRemitModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">
              Save Remittance
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Collection Modal */}
      <Modal
        open={Boolean(reverseModal)}
        onClose={() => setReverseModal(null)}
        title={`Reverse Receipt — ${reverseModal?.receipt_number || ''}`}
        subtitle="Historical receipts are never deleted. Reversing marks the receipt reversed and adjusts any pending commission."
        size="sm"
      >
        <form onSubmit={handleReverseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reversal Reason *</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="e.g. Cheque dishonored / duplicate entry"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setReverseModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50">
              Confirm Reversal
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
        initialReceiptId={waTarget?.receiptId}
        initialTemplate="receipt"
      />
    </div>
  );
}
