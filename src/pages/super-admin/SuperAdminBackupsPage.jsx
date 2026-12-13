import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, RotateCcw } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatBytes, formatDateTime, getApiErrorMessage } from '../../utils/format.js';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';

export function SuperAdminBackupsPage() {
  const { showToast } = useToast();
  const [backups, setBackups] = useState([]);
  const [firms, setFirms] = useState([]);
  const [selectedFirmId, setSelectedFirmId] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoring, setRestoring] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, fRes] = await Promise.all([
        api.get('/super-admin/backups'),
        api.get('/super-admin/firms', { params: { limit: 100 } }),
      ]);
      setBackups(bRes.data.data || []);
      setFirms(fRes.data.data || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleBackupMaster = async () => {
    setCreating(true);
    try {
      const res = await api.post('/super-admin/backups', { scope: 'master' });
      showToast(`Master backup created: ${res.data.data.filename}`);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleBackupFirm = async () => {
    if (!selectedFirmId) {
      showToast('Select an agency firm first', 'error');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post('/super-admin/backups', { scope: 'firm', firmId: Number(selectedFirmId) });
      showToast(`Tenant backup created: ${res.data.data.filename}`);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const isMaster = restoreTarget.scope === 'master';
      const firmId = isMaster ? undefined : Number(restoreTarget.scope.replace('firm_', ''));
      await api.post('/super-admin/backups/restore', {
        scope: isMaster ? 'master' : 'firm',
        firmId,
        filename: restoreTarget.filename,
      });
      showToast(`Successfully restored ${restoreTarget.scope} from ${restoreTarget.filename}`);
      setRestoreTarget(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">SQLite Backups & Recovery</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Create verified hot SQLite backups for the master registry or individual tenant databases. A safety snapshot is always taken before any restore.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <button
          type="button"
          onClick={handleBackupMaster}
          disabled={creating}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
        >
          <DatabaseBackup className="w-4 h-4" />
          Backup Master Database
        </button>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={selectedFirmId}
            onChange={(e) => setSelectedFirmId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white min-w-[220px]"
          >
            <option value="">Select Agency Firm...</option>
            {firms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.firm_code} — {f.firm_name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleBackupFirm}
            disabled={creating || !selectedFirmId}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <DatabaseBackup className="w-4 h-4" />
            Backup Selected Firm
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <TableSkeleton columns={4} rows={5} />
        ) : backups.length === 0 ? (
          <EmptyState title="No backups available" description="Create a verified SQLite backup above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Backup File</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {backups.map((b) => (
                  <tr key={b.filename} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-900">{b.filename}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{b.scope}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                      {formatBytes(b.sizeBytes)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{formatDateTime(b.createdAt)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={handleConfirmRestore}
        loading={restoring}
        danger
        title="Confirm Database Restore"
        message={`Restore ${restoreTarget?.scope} from ${restoreTarget?.filename}? A fresh safety snapshot will automatically be created before replacing the live SQLite file.`}
        confirmLabel="Restore Database"
      />
    </div>
  );
}
