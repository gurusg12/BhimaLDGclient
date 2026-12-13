import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  formatBps,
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

export function CommissionsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('commissions:write');

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [receiveTarget, setReceiveTarget] = useState(null);
  const [receiveForm, setReceiveForm] = useState({
    amountRupees: '',
    receivedDate: todayInputDate(),
    statementReference: '',
    paymentMode: 'neft',
    postToIncome: true,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/commissions', {
        params: { search, status: statusFilter, page, limit: 15 },
      });
      setItems(res.data.data?.items || []);
      setSummary(res.data.data?.summary || null);
      setMeta(res.data.meta || null);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openReceive = (c) => {
    setReceiveTarget(c);
    setReceiveForm({
      amountRupees: paiseToRupeesString(c.pending_amount_paise),
      receivedDate: todayInputDate(),
      statementReference: '',
      paymentMode: 'neft',
      postToIncome: true,
      notes: '',
    });
  };

  const handleReceive = async (e) => {
    e.preventDefault();
    if (!receiveTarget) return;
    setSaving(true);
    try {
      await api.post(`/commissions/${receiveTarget.id}/receive`, {
        amountPaise: rupeesInputToPaise(receiveForm.amountRupees),
        receivedDate: receiveForm.receivedDate,
        statementReference: receiveForm.statementReference,
        paymentMode: receiveForm.paymentMode,
        postToIncome: receiveForm.postToIncome,
        notes: receiveForm.notes,
      });
      showToast('Commission receipt posted and recognized in agency income');
      setReceiveTarget(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">LIC Commission Ledger</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Expected commissions generated from policy collections, reconciliation against LIC statements, and recognition into agency income.
        </p>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Expected Commission</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatINR(summary.totalExpectedPaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Received from LIC</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
              {formatINR(summary.totalReceivedPaise)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Pending Receivable</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
              {formatINR(summary.totalPendingPaise)}
            </div>
          </div>
        </div>
      )}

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
            placeholder="Search by policy number, customer, or LIC statement ref..."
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
          <option value="pending">Pending</option>
          <option value="partial">Partial</option>
          <option value="received">Received</option>
          <option value="adjusted">Adjusted</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={7} rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No commission records yet"
            description="Expected commissions are automatically calculated when premium collections are recorded."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Policy / Customer</th>
                  <th className="py-3 px-4">Type / Rate</th>
                  <th className="py-3 px-4 text-right">Expected</th>
                  <th className="py-3 px-4 text-right">Received</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-slate-900">{c.policy_number}</div>
                      <div className="text-xs text-slate-500">
                        {c.customer_name} {c.receipt_number ? `· ${c.receipt_number}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="capitalize font-medium text-slate-800">{c.commission_type.replace('_', ' ')}</div>
                      <div className="font-mono text-slate-500">{formatBps(c.rate_bps)} of {formatINR(c.basis_amount_paise)}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {formatINR(c.expected_amount_paise)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-emerald-700">
                      {formatINR(c.received_amount_paise)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-amber-700 font-semibold">
                      {formatINR(c.pending_amount_paise)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={c.status} />
                      {c.received_date && (
                        <div className="font-mono text-[11px] text-slate-400">{formatDate(c.received_date)}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canWrite && c.pending_amount_paise > 0 && c.status !== 'adjusted' ? (
                        <button
                          type="button"
                          onClick={() => openReceive(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-300 rounded-md hover:bg-emerald-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Received
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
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

      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Record Commission Received — Policy ${receiveTarget?.policy_number || ''}`}
        subtitle={receiveTarget ? `Pending balance: ${formatINR(receiveTarget.pending_amount_paise)}` : ''}
        size="sm"
      >
        <form onSubmit={handleReceive} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Received Amount (INR) *</label>
            <input
              type="number"
              step="0.01"
              required
              value={receiveForm.amountRupees}
              onChange={(e) => setReceiveForm({ ...receiveForm, amountRupees: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Credit Date *</label>
            <input
              type="date"
              required
              value={receiveForm.receivedDate}
              onChange={(e) => setReceiveForm({ ...receiveForm, receivedDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">LIC Commission Bill / NEFT Ref</label>
            <input
              value={receiveForm.statementReference}
              onChange={(e) => setReceiveForm({ ...receiveForm, statementReference: e.target.value })}
              placeholder="e.g. LIC-COMM-2026-12"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={receiveForm.postToIncome}
              onChange={(e) => setReceiveForm({ ...receiveForm, postToIncome: e.target.checked })}
              className="rounded border-slate-300"
            />
            Automatically post received amount to Agency Income ledger
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setReceiveTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50">
              {saving ? 'Posting...' : 'Record Receipt'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
