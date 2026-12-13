import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Info, ShieldAlert, Smartphone, Wallet } from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatKES } from '../shared/domain';
import type { SimulatedPaymentRecord } from '../shared/types';

const PLANS: Array<{
  tier: 'Basic' | 'Growth' | 'Professional';
  audience: string;
  demoPriceLabel: string;
  features: string[];
}> = [
  {
    tier: 'Basic',
    audience: 'For starting hardware shops',
    demoPriceLabel: 'Free Basic Listing (Demo)',
    features: ['Public business storefront', 'Up to 10 active product listings', 'Standard matched RFQ inbox'],
  },
  {
    tier: 'Growth',
    audience: 'For regional suppliers',
    demoPriceLabel: 'Indicative Experiment: KES 1,500 / mo (Demo)',
    features: ['Expanded catalogue capacity', 'Enquiry response tracking', 'Storefront gallery & delivery zones'],
  },
  {
    tier: 'Professional',
    audience: 'For multi-branch merchants & yards',
    demoPriceLabel: 'Indicative Experiment: KES 3,000 / mo (Demo)',
    features: ['Multi-user business team roles', 'Lead & quote conversion insights', 'Priority moderation support'],
  },
];

export function PaymentsPage() {
  const { user, quickSignInDemo } = useAuth();
  const [records, setRecords] = useState<SimulatedPaymentRecord[]>([]);
  const [adapterLabel, setAdapterLabel] = useState('Demonstration Payment Adapter (Simulated)');
  const [purpose, setPurpose] = useState('Supplier Growth Plan — Pilot Experiment (Demo)');
  const [amountKes, setAmountKes] = useState(1500);
  const [method, setMethod] = useState<SimulatedPaymentRecord['method']>('M-Pesa (Simulated Daraja)');
  const [phoneOrAccount, setPhoneOrAccount] = useState('0712340111');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedTierMsg, setSelectedTierMsg] = useState<string | null>(null);

  const loadPayments = () => {
    if (!user) return;
    apiClient.getPayments().then((res) => {
      setAdapterLabel(res.data.adapterLabel);
      setRecords(res.data.records);
    });
  };

  useEffect(() => {
    loadPayments();
  }, [user]);

  const handleSimulatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!user) {
      await quickSignInDemo('buyer@demo.jijenge.co.ke');
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `demo-pay-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
      const res = await apiClient.simulatePayment({
        idempotencyKey,
        purpose,
        amountKes: Number(amountKes),
        method,
        phoneOrAccount,
      });
      setFeedback(
        `Simulated transaction ${res.data.record.referenceCode} created (${res.data.record.status}). Use "Simulate Daraja Callback" below to test reconciliation.`,
      );
      loadPayments();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to run payment simulation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateCallback = async (ref: string) => {
    await apiClient.triggerSimulatedCallback(ref, 'Confirmed (Simulated)');
    setFeedback(`Callback signature verified & ${ref} reconciled as Confirmed (Simulated).`);
    loadPayments();
  };

  const handleSelectPlan = async (tier: 'Basic' | 'Growth' | 'Professional') => {
    if (!user) {
      await quickSignInDemo('supplier@demo.jijenge.co.ke');
    }
    try {
      await apiClient.selectSubscription(tier);
      setSelectedTierMsg(`Storefront subscription updated to ${tier} (Indicative Demo).`);
    } catch (err) {
      setSelectedTierMsg(
        err instanceof ApiClientError
          ? `${err.message} (Switch to Demo Supplier to test business plan selection.)`
          : 'Switch to Demo Supplier to test business plan selection.',
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="pb-6 border-b border-[#E2E6E0]">
        <p className="text-xs font-semibold text-[#245A45] mb-1">
          Simulated Financial Architecture · No Live Money Collected
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
          Payments, Supplier Plans & Future Wallet Concept
        </h1>
        <p className="text-sm text-[#202B28]/70 mt-1 max-w-3xl">
          Demonstrates Jijenge’s idempotent payment-provider abstraction ({adapterLabel}). No real M-Pesa charges, card processing, or stored-value escrow are active in this visual prototype.
        </p>
      </div>

      {/* Warning Notice */}
      <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-4 flex items-start gap-3 text-xs text-[#202B28]/85">
        <Info className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
        <span>
          <strong>Compliance Boundary:</strong> Production payments will integrate Safaricom Daraja 3.0 and regulated payment partners via server-side signed callbacks and reconciliation ledgers. All buttons on this screen simulate state transitions only.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Payment Screen Simulation */}
        <section className="lg:col-span-7 bg-white border border-[#E2E6E0] rounded-md p-6 space-y-5">
          <h2 className="font-display font-bold text-xl text-[#202B28]">
            Simulated Payment Initiation & Callback Reconciliation
          </h2>

          {error && (
            <div className="text-xs text-red-800 bg-red-50 border border-red-200 p-3 rounded-md flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {feedback && (
            <div className="text-xs text-[#245A45] bg-[#F2F4F1] border border-[#245A45]/30 p-3 rounded-md flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          <form onSubmit={handleSimulatePayment} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="pay-purpose" className="block text-xs font-semibold mb-1">Order or Service Summary</label>
                <input
                  id="pay-purpose"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="pay-amount" className="block text-xs font-semibold mb-1">Amount (KES, Simulated)</label>
                <input
                  id="pay-amount"
                  type="number"
                  min={100}
                  required
                  value={amountKes}
                  onChange={(e) => setAmountKes(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="pay-phone" className="block text-xs font-semibold mb-1">M-Pesa Phone / Account Ref</label>
                <input
                  id="pay-phone"
                  required
                  value={phoneOrAccount}
                  onChange={(e) => setPhoneOrAccount(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold mb-2">Conceptual Payment Method</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['M-Pesa (Simulated Daraja)', 'Bank Transfer (Demo)', 'Card (Demo)'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`p-3 rounded-md border text-left text-xs font-semibold transition-colors flex items-center gap-2 ${
                      method === m
                        ? 'bg-[#245A45] text-white border-[#245A45]'
                        : 'bg-[#F2F4F1] text-[#202B28] border-[#E2E6E0]'
                    }`}
                  >
                    {m.startsWith('M-Pesa') ? <Smartphone className="w-4 h-4 shrink-0" /> : <CreditCard className="w-4 h-4 shrink-0" />}
                    <span>{m}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md"
            >
              {submitting ? 'Simulating...' : 'Run Payment Simulation'}
            </button>
          </form>

          {/* Transaction Log */}
          <div className="pt-4 border-t border-[#E2E6E0] space-y-3">
            <h3 className="font-display font-semibold text-sm text-[#202B28]">
              Recent Simulated Payment References ({records.length})
            </h3>
            {records.length === 0 ? (
              <p className="text-xs text-[#202B28]/65">
                Submit a simulated payment above to observe idempotent reference generation and callback verification.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E6E0] border border-[#E2E6E0] rounded-md">
                {records.map((rec) => (
                  <div key={rec.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-[#202B28]">
                        {rec.referenceCode} · <span className="text-[#245A45]">{rec.status}</span>
                      </div>
                      <div className="text-[#202B28]/70 mt-0.5">
                        {rec.purpose} · {rec.method} · Total: <strong className="font-mono tabular-nums">{formatKES(rec.totalKes)}</strong>
                      </div>
                    </div>
                    {rec.status === 'Initiated (Demo)' && (
                      <button
                        type="button"
                        onClick={() => handleSimulateCallback(rec.referenceCode)}
                        className="px-3 py-1.5 bg-[#245A45] text-white text-xs font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
                      >
                        Simulate Daraja Callback
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Future Jijenge Wallet Concept */}
        <aside className="lg:col-span-5 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#245A45]">
            <Wallet className="w-5 h-5" />
            <span className="text-xs font-semibold">Future Roadmap Concept</span>
          </div>
          <h2 className="font-display font-bold text-xl text-[#202B28]">
            Future Jijenge Wallet Concept (Not Active)
          </h2>
          <p className="text-xs text-[#202B28]/80 leading-relaxed">
            No live stored-value wallet or escrow account exists in this prototype. Future regulated phases may integrate licensed partners to support:
          </p>
          <ul className="space-y-2 text-xs text-[#202B28]/85 border-t border-[#D7DDD5] pt-3">
            <li>· Consolidated transaction history & downloadable PDF receipts</li>
            <li>· Verified supplier settlement schedules</li>
            <li>· Refund tracking & dispute audit trails</li>
            <li>· Business subscription billing records</li>
          </ul>
        </aside>
      </div>

      {/* Supplier Subscriptions */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display font-bold text-2xl text-[#202B28]">
            Supplier Subscription Concepts (Indicative Demo Experiments)
          </h2>
          <p className="text-sm text-[#202B28]/70 mt-1">
            Basic buyer discovery and worker job browsing remain free. Business-side plans are indicative pilot experiments only—not final commercial pricing.
          </p>
          {selectedTierMsg && (
            <div className="mt-3 text-xs font-medium text-[#245A45] bg-[#F2F4F1] border border-[#245A45]/30 p-3 rounded-md">
              {selectedTierMsg}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PLANS.map((plan) => (
            <div key={plan.tier} className="bg-white border border-[#E2E6E0] rounded-md p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#245A45]">{plan.audience}</div>
                <h3 className="font-display font-bold text-xl text-[#202B28]">{plan.tier}</h3>
                <div className="font-mono text-sm font-semibold text-[#202B28] tabular-nums">{plan.demoPriceLabel}</div>
                <ul className="space-y-2 text-sm text-[#202B28]/80 pt-2 border-t border-[#F2F4F1]">
                  {plan.features.map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleSelectPlan(plan.tier)}
                className="w-full px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md transition-colors"
              >
                Select {plan.tier} (Demo)
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
