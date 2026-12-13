import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Save, KeyRound } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatBytes, formatDateTime, getApiErrorMessage } from '../../utils/format.js';

export function SettingsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('settings:write');
  const canBackup = hasPermission('backups:manage');
  const canAudit = hasPermission('audit:read');

  const [tab, setTab] = useState('profile');
  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState(null);
  const [backups, setBackups] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const load = useCallback(async () => {
    try {
      const [pRes, sRes] = await Promise.all([api.get('/firm/profile'), api.get('/firm/settings')]);
      const f = pRes.data.data.firm;
      setProfile({
        firmName: f.firm_name || '',
        agentName: f.agent_name || '',
        agencyCode: f.agency_code || '',
        branchCode: f.branch_code || '',
        divisionName: f.division_name || '',
        phone: f.phone || '',
        address: f.address || '',
        city: f.city || '',
        state: f.state || '',
        pincode: f.pincode || '',
        panNumber: f.pan_number || '',
        gstNumber: f.gst_number || '',
      });
      setSettings(sRes.data.data);

      if (canBackup) {
        const bRes = await api.get('/firm/backups');
        setBackups(bRes.data.data || []);
      }
      if (canAudit) {
        const aRes = await api.get('/firm/audit-logs', { params: { limit: 40 } });
        setAuditLogs(aRes.data.data || []);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  }, [canBackup, canAudit, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/firm/profile', profile);
      showToast('Agency profile saved');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/firm/settings', {
        receipt_prefix: settings.receipt_prefix,
        default_gst_bps: Number(settings.default_gst_bps),
        default_first_year_commission_bps: Number(settings.default_first_year_commission_bps),
        default_renewal_commission_bps: Number(settings.default_renewal_commission_bps),
        default_loan_interest_bps: Number(settings.default_loan_interest_bps),
        grace_period_days: Number(settings.grace_period_days),
        reminder_days_before_due: Number(settings.reminder_days_before_due),
        maturity_alert_days: Number(settings.maturity_alert_days),
        whatsapp_country_code: String(settings.whatsapp_country_code || '91').replace(/\D/g, '') || '91',
        whatsapp_upi_id: settings.whatsapp_upi_id || '',
        whatsapp_footer_note: settings.whatsapp_footer_note || '',
      });
      showToast('Business rules saved');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showToast('New passwords do not match', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      showToast('Password updated successfully');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    setSaving(true);
    try {
      const res = await api.post('/firm/backups');
      showToast(`Backup created: ${res.data.data.filename}`);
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
        <h2 className="text-xl font-bold text-slate-900">Agency Settings & Security</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure LIC agency profile, default commission/reminder rules, backups, and security credentials.
        </p>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {[
          { id: 'profile', label: 'Agency Profile' },
          { id: 'rules', label: 'Business Rules' },
          { id: 'security', label: 'Password' },
          ...(canBackup ? [{ id: 'backups', label: 'Backups' }] : []),
          ...(canAudit ? [{ id: 'audit', label: 'Audit Logs' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && profile && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Agency Name</label>
              <input disabled={!canWrite} value={profile.firmName} onChange={(e) => setProfile({ ...profile, firmName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Principal Agent Name</label>
              <input disabled={!canWrite} value={profile.agentName} onChange={(e) => setProfile({ ...profile, agentName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LIC Agency Code</label>
              <input disabled={!canWrite} value={profile.agencyCode} onChange={(e) => setProfile({ ...profile, agencyCode: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LIC Branch Code</label>
              <input disabled={!canWrite} value={profile.branchCode} onChange={(e) => setProfile({ ...profile, branchCode: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Division</label>
              <input disabled={!canWrite} value={profile.divisionName} onChange={(e) => setProfile({ ...profile, divisionName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input disabled={!canWrite} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Office Address</label>
              <input disabled={!canWrite} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input disabled={!canWrite} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">PAN / GST</label>
              <div className="grid grid-cols-2 gap-2">
                <input disabled={!canWrite} placeholder="PAN" value={profile.panNumber} onChange={(e) => setProfile({ ...profile, panNumber: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
                <input disabled={!canWrite} placeholder="GSTIN" value={profile.gstNumber} onChange={(e) => setProfile({ ...profile, gstNumber: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
              </div>
            </div>
          </div>
          {canWrite && (
            <div className="pt-2">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50">
                <Save className="w-4 h-4" />
                Save Agency Profile
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'rules' && settings && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Receipt Number Prefix</label>
              <input disabled={!canWrite} value={settings.receipt_prefix || ''} onChange={(e) => setSettings({ ...settings, receipt_prefix: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default First-Year Commission (bps, 2500 = 25%)</label>
              <input type="number" disabled={!canWrite} value={settings.default_first_year_commission_bps ?? 2500} onChange={(e) => setSettings({ ...settings, default_first_year_commission_bps: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default Renewal Commission (bps, 500 = 5%)</label>
              <input type="number" disabled={!canWrite} value={settings.default_renewal_commission_bps ?? 500} onChange={(e) => setSettings({ ...settings, default_renewal_commission_bps: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Reminder Lead Time (Days)</label>
              <input type="number" disabled={!canWrite} value={settings.reminder_days_before_due ?? 7} onChange={(e) => setSettings({ ...settings, reminder_days_before_due: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Maturity Alert Lead Time (Days)</label>
              <input type="number" disabled={!canWrite} value={settings.maturity_alert_days ?? 90} onChange={(e) => setSettings({ ...settings, maturity_alert_days: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Policy Grace Period (Days)</label>
              <input type="number" disabled={!canWrite} value={settings.grace_period_days ?? 30} onChange={(e) => setSettings({ ...settings, grace_period_days: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp Default Country Code</label>
              <input disabled={!canWrite} placeholder="91" value={settings.whatsapp_country_code ?? '91'} onChange={(e) => setSettings({ ...settings, whatsapp_country_code: e.target.value.replace(/\D/g, '').slice(0, 4) })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Agency UPI ID (Shown on WhatsApp Due Reminders)</label>
              <input disabled={!canWrite} placeholder="e.g. agencyname@upi (optional)" value={settings.whatsapp_upi_id || ''} onChange={(e) => setSettings({ ...settings, whatsapp_upi_id: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Custom WhatsApp Footer Note</label>
              <input disabled={!canWrite} placeholder="e.g. Office Hours: Mon–Sat 10 AM – 7 PM" value={settings.whatsapp_footer_note || ''} onChange={(e) => setSettings({ ...settings, whatsapp_footer_note: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          {canWrite && (
            <div className="pt-2">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50">
                <Save className="w-4 h-4" />
                Save Business Rules
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'security' && (
        <form onSubmit={handleChangePassword} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
            <input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New Password (min 8 chars)</label>
            <input type="password" required minLength={8} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Confirm New Password</label>
            <input type="password" required minLength={8} value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50">
            <KeyRound className="w-4 h-4" />
            Update Password
          </button>
        </form>
      )}

      {tab === 'backups' && canBackup && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden max-w-3xl">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Agency Tenant Database Backups</h3>
              <p className="text-xs text-slate-500 mt-0.5">Verified snapshots of your isolated SQLite database.</p>
            </div>
            <button type="button" onClick={handleCreateBackup} disabled={saving} className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50">
              <DatabaseBackup className="w-4 h-4" />
              Create Backup Now
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {backups.length === 0 ? (
              <div className="p-6 text-center text-slate-500">No agency backups created yet.</div>
            ) : (
              backups.map((b) => (
                <div key={b.filename} className="px-5 py-3 flex items-center justify-between font-mono">
                  <span className="text-slate-900">{b.filename}</span>
                  <span className="text-slate-500">{formatBytes(b.sizeBytes)} · {formatDateTime(b.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && canAudit && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-4 font-mono text-slate-500 whitespace-nowrap">{formatDateTime(a.created_at)}</td>
                  <td className="py-2 px-4 text-slate-700">{a.user_email || '—'}</td>
                  <td className="py-2 px-4 font-mono font-semibold text-slate-900">{a.action}</td>
                  <td className="py-2 px-4 text-slate-600">{a.entity_type} #{a.entity_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
