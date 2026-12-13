import { useCallback, useEffect, useState } from 'react';
import { Plus, RotateCcw, Search } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage, rupeesInputToPaise, todayInputDate } from '../../utils/format.js';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';

const EXPENSE_CATEGORIES = [
  'Office Rent',
  'Staff Salary',
  'Client Servicing & Travel',
  'Marketing & Printing',
  'Utilities & Internet',
  'Software & Compliance',
  'Miscellaneous',
];

export function ExpensesPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('expenses:write');

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    category: 'Office Rent',
    title: '',
    vendorName: '',
    amountRupees: '',
    expenseDate: todayInputDate(),
    paymentMode: 'upi',
    receiptRef: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/expenses', { params: { search, category, page, limit: 15 } });
      setItems(res.data.data?.items || []);
      setSummary(res.data.data?.summary || null);
      setMeta(res.data.meta || null);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/expenses', {
        category: form.category,
        title: form.title,
        vendorName: form.vendorName,
        amountPaise: rupeesInputToPaise(form.amountRupees),
        expenseDate: form.expenseDate,
        paymentMode: form.paymentMode,
        receiptRef: form.receiptRef,
        notes: form.notes,
      });
      showToast('Agency expense recorded');
      setCreateOpen(false);
      setForm({ category: 'Office Rent', title: '', vendorName: '', amountRupees: '', expenseDate: todayInputDate(), paymentMode: 'upi', receiptRef: '', notes: '' });
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setSaving(true);
    try {
      await api.post(`/expenses/${reverseTarget.id}/reverse`, { reason: reverseReason });
      showToast(`Reversing expense entry posted for ${reverseTarget.reference_code}`);
      setReverseTarget(null);
      setReverseReason('');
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
          <h2 className="text-xl font-bold text-slate-900">Agency Expenses Ledger</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track agency operating costs with immutable audit trails and reversing entries.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Record Expense
          </button>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Net Operating Expenses</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-rose-700">
              {formatINR(summary.netExpensePaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Gross Posted Debits</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatINR(summary.grossExpensePaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Reversed Adjustments</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
              {formatINR(summary.reversedPaise)}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search reference, title, or vendor..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} rows={5} />
        ) : items.length === 0 ? (
          <EmptyState title="No expenses recorded" description="Log office rent, staff salaries, and servicing costs here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Ref / Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description / Vendor</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs">
                      <div className="font-semibold text-slate-900">{item.reference_code}</div>
                      <div className="text-slate-500">{formatDate(item.expense_date)}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{item.category}</td>
                    <td className="py-3 px-4">
                      <div className="text-sm text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500">
                        {[item.vendor_name, item.receipt_ref].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs uppercase text-slate-600">{item.payment_mode}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold ${
                        item.amount_paise < 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatINR(item.amount_paise)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canWrite && !item.is_reversal && !item.has_reversal ? (
                        <button
                          type="button"
                          onClick={() => setReverseTarget(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reverse
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {item.is_reversal ? 'Reversal' : item.has_reversal ? 'Reversed' : '—'}
                        </span>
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Record Agency Expense" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expense Date *</label>
              <input
                type="date"
                required
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vendor / Payee</label>
              <input
                value={form.vendorName}
                onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (INR) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.amountRupees}
                onChange={(e) => setForm({ ...form, amountRupees: e.target.value })}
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
                <option value="neft">NEFT / Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bill / Invoice Ref</label>
              <input
                value={form.receiptRef}
                onChange={(e) => setForm({ ...form, receiptRef: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">
              Post Expense
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={`Reverse Expense — ${reverseTarget?.reference_code || ''}`}
        size="sm"
      >
        <form onSubmit={handleReverse} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reversal Reason *</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setReverseTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50">
              Post Reversal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
