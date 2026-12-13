import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  ReceiptIndianRupee,
  Wallet,
  TrendingDown,
  BadgePercent,
  ShieldAlert,
  Landmark,
  CalendarClock,
  Bell,
  BarChart3,
  Settings,
  Building2,
  ClipboardList,
  DatabaseBackup,
  UserCog,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

const FIRM_NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard:read' },
    ],
  },
  {
    label: 'Policy Operations',
    items: [
      { to: '/customers', label: 'Customers', icon: Users, perm: 'customers:read' },
      { to: '/policies', label: 'Policies', icon: FileText, perm: 'policies:read' },
      { to: '/collections', label: 'Collections', icon: ReceiptIndianRupee, perm: 'collections:read' },
    ],
  },
  {
    label: 'Agency Accounting',
    items: [
      { to: '/commissions', label: 'Commissions', icon: BadgePercent, perm: 'commissions:read' },
      { to: '/income', label: 'Agency Income', icon: Wallet, perm: 'income:read' },
      { to: '/expenses', label: 'Agency Expenses', icon: TrendingDown, perm: 'expenses:read' },
    ],
  },
  {
    label: 'Servicing Desk',
    items: [
      { to: '/claims', label: 'Claims', icon: ShieldAlert, perm: 'claims:read' },
      { to: '/loans', label: 'Policy Loans', icon: Landmark, perm: 'loans:read' },
      { to: '/maturity', label: 'Maturity Tracker', icon: CalendarClock, perm: 'maturity:read' },
      { to: '/notifications', label: 'Reminders', icon: Bell, perm: 'notifications:read' },
      { to: '/reports', label: 'Reports & CSV', icon: BarChart3, perm: 'reports:read' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/users', label: 'Team & Roles', icon: UserCog, perm: 'users:read' },
      { to: '/settings', label: 'Firm Settings', icon: Settings, perm: 'settings:read' },
    ],
  },
];

const SUPER_ADMIN_NAV_GROUPS = [
  {
    label: 'Platform Governance',
    items: [
      { to: '/super-admin/dashboard', label: 'Platform Overview', icon: LayoutDashboard },
      { to: '/super-admin/firms', label: 'Agency Firms', icon: Building2 },
      { to: '/super-admin/audit-logs', label: 'Audit Logs', icon: ClipboardList },
      { to: '/super-admin/backups', label: 'Backups & Restore', icon: DatabaseBackup },
    ],
  },
];

export function AppShell() {
  const { user, firm, logout, hasPermission } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isSuperAdmin = user?.type === 'super_admin';
  const navGroups = isSuperAdmin
    ? SUPER_ADMIN_NAV_GROUPS
    : FIRM_NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => !item.perm || hasPermission(item.perm)),
      })).filter((g) => g.items.length > 0);

  const flatItems = navGroups.flatMap((g) => g.items);
  const activeItem = flatItems.find((item) => location.pathname.startsWith(item.to));

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="min-w-0">
          <span className="text-base font-bold tracking-tight text-white block truncate">BimaLedger</span>
          <span className="text-xs text-slate-400 block truncate">
            {isSuperAdmin ? 'Super Admin Console' : firm?.firmName || 'LIC Agency Workspace'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-xs font-medium text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800 shrink-0">
        {!isSuperAdmin && firm && (
          <div className="mb-3 text-xs text-slate-400 space-y-0.5">
            <div className="font-mono text-slate-300 truncate">{firm.firmCode}</div>
            {firm.agencyCode && <div className="truncate">Agency: {firm.agencyCode}</div>}
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full z-50">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {isSuperAdmin ? 'Platform' : firm?.firmName || 'Agency'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {activeItem?.label || 'Workspace'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-900 leading-tight">{user?.fullName}</div>
              <div className="text-xs text-slate-500 capitalize">
                {String(user?.role || '').replace(/_/g, ' ')}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
