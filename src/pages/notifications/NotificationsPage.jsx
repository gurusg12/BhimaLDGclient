import { useCallback, useEffect, useState } from 'react';
import { BellRing, Send, Check, Plus, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatDateTime, getApiErrorMessage, todayInputDate } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

export function NotificationsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('notifications:write');

  const [items, setItems] = useState([]);
  const [queueSummary, setQueueSummary] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [waTarget, setWaTarget] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    type: 'general',
    channel: 'in_app',
    title: '',
    message: '',
    dueDate: todayInputDate(),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { limit: 40 } });
      setItems(res.data.data?.items || []);
      setQueueSummary(res.data.data?.queueSummary || null);
      setUnreadCount(res.data.data?.unreadCount || 0);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleGenerate = async () => {
    setWorking(true);
    try {
      const res = await api.post('/notifications/generate-reminders');
      showToast(res.data.message);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleDispatchQueue = async () => {
    setWorking(true);
    try {
      const res = await api.post('/notifications/process-queue');
      showToast(res.data.message);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setWorking(true);
    try {
      await api.post('/notifications', form);
      showToast('Reminder created');
      setCreateOpen(false);
      setForm({ type: 'general', channel: 'in_app', title: '', message: '', dueDate: todayInputDate() });
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reminders & Notification Queue</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {unreadCount} unread alert(s) · Queue: {queueSummary?.pending || 0} pending · {queueSummary?.sent || 0} dispatched
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={working}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              Scan Due & Maturities
            </button>
            <button
              type="button"
              onClick={handleDispatchQueue}
              disabled={working}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Process Queue ({queueSummary?.pending || 0})
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Custom Reminder
            </button>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={4} rows={5} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No notifications yet"
            description="Run 'Scan Due & Maturities' to generate upcoming premium and maturity reminders from active policies."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <StatusText status={n.type === 'overdue' ? 'overdue' : n.status} label={n.type.replace('_', ' ')} />
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500">{formatDateTime(n.created_at)}</span>
                    {n.due_date && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-slate-600">Due {formatDate(n.due_date)}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{n.title}</div>
                  <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.customer_id && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: n.customer_id,
                            policyId: n.policy_id || 'all',
                            template:
                              n.type === 'overdue'
                                ? 'overdue'
                                : n.type === 'maturity'
                                ? 'maturity'
                                : 'premium_due',
                            channel: 'whatsapp',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                        WA
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWaTarget({
                            customerId: n.customer_id,
                            policyId: n.policy_id || 'all',
                            template:
                              n.type === 'overdue'
                                ? 'overdue'
                                : n.type === 'maturity'
                                ? 'maturity'
                                : 'premium_due',
                            channel: 'sms',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        SMS
                      </button>
                    </>
                  )}
                  {n.status === 'unread' && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Reminder" size="sm">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
            <textarea required rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Date</label>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={working} className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg disabled:opacity-50">Save</button>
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
        onLogged={load}
      />
    </div>
  );
}
