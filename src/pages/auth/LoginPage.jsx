import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ShieldCheck, ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getApiErrorMessage } from '../../utils/format.js';

export function LoginPage() {
  const { needsSetup, setupPlatform, loginFirm, loginSuperAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('firm'); // 'firm' | 'super_admin'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-run setup state
  const [setupForm, setSetupForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    createSampleFirm: true,
  });

  // Login forms
  const [firmForm, setFirmForm] = useState({ firmCode: '', email: '', password: '' });
  const [adminForm, setAdminForm] = useState({ email: '', password: '' });

  const handleSetupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (setupForm.password !== setupForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await setupPlatform({
        fullName: setupForm.fullName,
        email: setupForm.email,
        password: setupForm.password,
        createSampleFirm: setupForm.createSampleFirm,
      });
      showToast(
        result.sampleFirm
          ? `Platform initialized. Sample agency ${result.sampleFirm.firmCode} is ready.`
          : 'Platform administrator account created.'
      );
      navigate('/super-admin/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirmLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginFirm(firmForm);
      showToast('Signed in to agency workspace');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuperAdminLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginSuperAdmin(adminForm);
      showToast('Signed in to Super Admin console');
      navigate('/super-admin/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Brand Context Panel */}
      <div className="lg:w-[46%] bg-slate-900 text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <div className="text-xl font-bold tracking-tight text-white">BimaLedger</div>
          <h1 className="mt-12 text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-white max-w-md [text-wrap:balance]">
            Multi-tenant ledger & policy servicing for LIC agencies.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
            Every registered agency operates on its own isolated SQLite database with exact paise accounting, fiduciary collection tracking, automated commission schedules, and audit trails.
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-8 border-t border-slate-800 max-w-lg">
            <div>
              <div className="text-sm font-semibold text-white">Tenant Isolation</div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Dedicated SQLite file per firm resolved strictly from verified session tokens.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Fiduciary Accounting</div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                Customer premiums stay separate from agency income, expenses, and LIC commissions.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 text-xs text-slate-400">
          BimaLedger Platform · SQLite WAL Storage · Role-Based Access Control
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          {needsSetup ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold">
                <Lock className="w-4 h-4" />
                <span>Initial Platform Setup</span>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">Create Super Admin Account</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                No platform administrator exists yet. Set up your credentials to initialize BimaLedger.
              </p>

              {error && (
                <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={setupForm.fullName}
                    onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Administrator Email</label>
                  <input
                    type="email"
                    required
                    value={setupForm.email}
                    onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                    placeholder="admin@agencyplatform.in"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Password (min 8 chars)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={setupForm.password}
                      onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Confirm Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={setupForm.confirmPassword}
                      onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setupForm.createSampleFirm}
                    onChange={(e) => setSetupForm({ ...setupForm, createSampleFirm: e.target.checked })}
                    className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    Also provision a starter LIC agency (<span className="font-mono font-medium">LIC001</span>) with sample customers, policies, and receipts using your same email and password.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Initializing Platform...' : 'Initialize Platform'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('firm');
                    setError('');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'firm' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Agency Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('super_admin');
                    setError('');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'super_admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Super Admin
                </button>
              </div>

              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'firm' ? 'Sign in to Agency Workspace' : 'Super Admin Sign In'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'firm'
                  ? 'Enter your agency firm code and staff credentials.'
                  : 'Platform-level firm governance and subscription management.'}
              </p>

              {error && (
                <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {error}
                </div>
              )}

              {mode === 'firm' ? (
                <form onSubmit={handleFirmLogin} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Firm Code</label>
                    <input
                      type="text"
                      required
                      value={firmForm.firmCode}
                      onChange={(e) => setFirmForm({ ...firmForm, firmCode: e.target.value.toUpperCase() })}
                      placeholder="e.g. LIC001"
                      className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={firmForm.email}
                      onChange={(e) => setFirmForm({ ...firmForm, email: e.target.value })}
                      placeholder="agent@agency.in"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                    <input
                      type="password"
                      required
                      value={firmForm.password}
                      onChange={(e) => setFirmForm({ ...firmForm, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Signing In...' : 'Sign In to Agency'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSuperAdminLogin} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Super Admin Email</label>
                    <input
                      type="email"
                      required
                      value={adminForm.email}
                      onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                      placeholder="admin@platform.in"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                    <input
                      type="password"
                      required
                      value={adminForm.password}
                      onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Verifying...' : 'Sign In as Super Admin'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
