import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../../services/api.js';
import { formatDate, formatDateTime, formatINR, getApiErrorMessage } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';

export function SuperAdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/super-admin/dashboard')
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <TableSkeleton columns={5} rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">{error}</div>
    );
  }

  const s = data.summary;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Platform Overview</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Multi-tenant agency registry, subscription billing, and database health.
          </p>
        </div>
        <Link
          to="/super-admin/firms"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          Manage Agency Firms
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Registered Firms</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{s.totalFirms}</div>
          <div className="mt-1 text-xs text-slate-500">
            {s.activeFirms} active · {s.suspendedFirms} suspended · {s.inactiveFirms} inactive
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Active Subscriptions</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{s.activeSubscriptions}</div>
          <div className="mt-1 text-xs text-slate-500">Across Starter, Pro & Enterprise</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Active Subscription Value</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatINR(s.activeSubscriptionValuePaise)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Current billed plans</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Master Database Integrity</div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-2xl font-bold font-mono uppercase text-emerald-700">
              {data.health.masterIntegrity}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">{data.health.backupCount} verified backup(s) stored</div>
        </div>
      </div>

      {/* Recent Firms */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Recently Provisioned Agencies</h3>
          <Link to="/super-admin/firms" className="text-xs font-medium text-blue-700 hover:underline">
            View all firms
          </Link>
        </div>
        {data.recentFirms.length === 0 ? (
          <EmptyState
            title="No agency firms provisioned yet"
            description="Register your first LIC agency to provision its dedicated SQLite tenant database."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Firm Code</th>
                  <th className="py-3 px-4">Agency Name</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Renewal Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.recentFirms.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{f.firm_code}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{f.firm_name}</td>
                    <td className="py-3 px-4 text-slate-600">{f.agent_name}</td>
                    <td className="py-3 px-4 text-slate-600">{f.plan_name || '—'}</td>
                    <td className="py-3 px-4">
                      <StatusText status={f.status} />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                      {formatDate(f.subscription_end_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Platform Audit Logs */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Recent Platform Activity</h3>
          <Link to="/super-admin/audit-logs" className="text-xs font-medium text-blue-700 hover:underline">
            Full audit log
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {data.recentLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-700">{log.actor_email || log.actor_type}</td>
                  <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">{log.action}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {log.entity_type} #{log.entity_id || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
