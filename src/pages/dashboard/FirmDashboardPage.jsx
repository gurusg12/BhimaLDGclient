import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { formatDate, formatINR, getApiErrorMessage } from '../../utils/format.js';
import { StatusText } from '../../components/ui/StatusText.jsx';
import { EmptyState, TableSkeleton } from '../../components/ui/EmptyState.jsx';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon.jsx';
import { WhatsAppModal } from '../../components/modals/WhatsAppModal.jsx';

export function FirmDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [waTarget, setWaTarget] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/reports/dashboard')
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
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <TableSkeleton columns={5} rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">{error}</div>
    );
  }

  const { customers, policies, collections, accounting, operational, dueSoonPolicies, recentCollections } = data;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Agency Overview</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live portfolio metrics, fiduciary premium collections, and agency financial standing.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/collections"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Record Collection
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Portfolio & Fiduciary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Active Policies</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {policies.activePolicies || 0}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {customers.totalCustomers || 0} customers · {policies.draftPolicies || 0} draft · {policies.overduePoliciesCount || 0} overdue
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Active Sum Assured</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatINR(policies.activeSumAssuredPaise)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {operational.openClaims} open claim(s) · {operational.activeLoans} active loan(s)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Pending Remittance to LIC</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {formatINR(collections.pendingRemittancePaise)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {collections.pendingRemittanceCount || 0} receipt(s) · Month collected: {formatINR(collections.monthCollectedPaise)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Agency Net Profit (Excl. Customer Funds)</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              accounting.netProfitPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(accounting.netProfitPaise)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Income {formatINR(accounting.agencyIncomePaise)} · Pending comm {formatINR(accounting.pendingCommissionPaise)}
          </div>
        </div>
      </div>

      {/* Two Operational Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Due & Overdue Policies (Next 30 Days)</h3>
              <p className="text-xs text-slate-500 mt-0.5">Active policies requiring premium follow-up</p>
            </div>
            <Link to="/policies" className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap">
              All policies
            </Link>
          </div>
          {dueSoonPolicies.length === 0 ? (
            <EmptyState
              title="No premiums due in the next 30 days"
              description="All active policy schedules are up to date."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Policy / Holder</th>
                    <th className="py-2.5 px-4">Due Date</th>
                    <th className="py-2.5 px-4 text-right">Premium</th>
                    <th className="py-2.5 px-4 text-right">Remind</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dueSoonPolicies.map((p) => {
                    const isOverdue = p.next_due_date < today;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <div className="font-mono text-xs font-semibold text-slate-900">{p.policy_number}</div>
                          <div className="text-xs text-slate-500">
                            {p.customer_name} · {p.customer_phone}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-mono text-xs tabular-nums text-slate-800">{formatDate(p.next_due_date)}</div>
                          <StatusText status={isOverdue ? 'overdue' : 'upcoming'} label={isOverdue ? 'Overdue' : 'Due Soon'} />
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                          {formatINR(p.total_premium_paise)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() =>
                              setWaTarget({
                                customerId: p.customer_id,
                                policyId: p.id,
                                template: isOverdue ? 'overdue' : 'premium_due',
                                channel: 'whatsapp',
                              })
                            }
                            title={`Send WhatsApp due reminder to ${p.customer_name}`}
                            className="inline-flex items-center justify-center p-1.5 text-[#16a34a] bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWaTarget({
                                customerId: p.customer_id,
                                policyId: p.id,
                                template: isOverdue ? 'overdue' : 'premium_due',
                                channel: 'sms',
                              })
                            }
                            title={`Send SMS due reminder to ${p.customer_name}`}
                            className="inline-flex items-center justify-center p-1.5 text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                          >
                            <MessageSquareText className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Premium Receipts</h3>
              <p className="text-xs text-slate-500 mt-0.5">Fiduciary customer collections & remittance status</p>
            </div>
            <Link to="/collections" className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap">
              All collections
            </Link>
          </div>
          {recentCollections.length === 0 ? (
            <EmptyState
              title="No collections recorded yet"
              description="Record a premium receipt against an active policy to generate receipts and track remittances."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Receipt / Policy</th>
                    <th className="py-2.5 px-4">Remittance</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentCollections.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-900">{c.receipt_number}</div>
                        <div className="text-xs text-slate-500">
                          {c.customer_name} · {c.policy_number} · {formatDate(c.collection_date)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusText status={c.status === 'reversed' ? 'reversed' : c.remittance_status} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                        {formatINR(c.total_amount_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <WhatsAppModal
        open={Boolean(waTarget)}
        onClose={() => setWaTarget(null)}
        customerId={waTarget?.customerId}
        initialChannel={waTarget?.channel || 'whatsapp'}
        initialPolicyId={waTarget?.policyId}
        initialTemplate={waTarget?.template}
      />
    </div>
  );
}
