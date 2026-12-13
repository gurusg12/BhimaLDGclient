import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';

import { SuperAdminDashboard } from './pages/super-admin/SuperAdminDashboard.jsx';
import { SuperAdminFirmsPage } from './pages/super-admin/SuperAdminFirmsPage.jsx';
import { SuperAdminAuditPage } from './pages/super-admin/SuperAdminAuditPage.jsx';
import { SuperAdminBackupsPage } from './pages/super-admin/SuperAdminBackupsPage.jsx';

import { FirmDashboardPage } from './pages/dashboard/FirmDashboardPage.jsx';
import { CustomersPage } from './pages/customers/CustomersPage.jsx';
import { PoliciesPage } from './pages/policies/PoliciesPage.jsx';
import { CollectionsPage } from './pages/collections/CollectionsPage.jsx';
import { CommissionsPage } from './pages/commissions/CommissionsPage.jsx';
import { IncomePage } from './pages/income/IncomePage.jsx';
import { ExpensesPage } from './pages/expenses/ExpensesPage.jsx';
import { ClaimsPage } from './pages/claims/ClaimsPage.jsx';
import { LoansPage } from './pages/loans/LoansPage.jsx';
import { MaturityPage } from './pages/maturity/MaturityPage.jsx';
import { NotificationsPage } from './pages/notifications/NotificationsPage.jsx';
import { ReportsPage } from './pages/reports/ReportsPage.jsx';
import { UsersPage } from './pages/settings/UsersPage.jsx';
import { SettingsPage } from './pages/settings/SettingsPage.jsx';

function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
      Loading BimaLedger workspace...
    </div>
  );
}

function RequireAuth({ allowType, children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowType && user.type !== allowType) {
    return <Navigate to={user.type === 'super_admin' ? '/super-admin/dashboard' : '/dashboard'} replace />;
  }
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.type === 'super_admin' ? '/super-admin/dashboard' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Super Admin Interface */}
            <Route
              path="/super-admin"
              element={
                <RequireAuth allowType="super_admin">
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/super-admin/dashboard" replace />} />
              <Route path="dashboard" element={<SuperAdminDashboard />} />
              <Route path="firms" element={<SuperAdminFirmsPage />} />
              <Route path="audit-logs" element={<SuperAdminAuditPage />} />
              <Route path="backups" element={<SuperAdminBackupsPage />} />
            </Route>

            {/* Agency Firm Interface (Firm Admin & Staff Roles) */}
            <Route
              path="/"
              element={
                <RequireAuth allowType="tenant_user">
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<FirmDashboardPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="policies" element={<PoliciesPage />} />
              <Route path="collections" element={<CollectionsPage />} />
              <Route path="commissions" element={<CommissionsPage />} />
              <Route path="income" element={<IncomePage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="claims" element={<ClaimsPage />} />
              <Route path="loans" element={<LoansPage />} />
              <Route path="maturity" element={<MaturityPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
