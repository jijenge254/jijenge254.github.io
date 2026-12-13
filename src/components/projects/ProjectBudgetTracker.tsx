import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Plus, TrendingUp } from 'lucide-react';
import { apiClient, ApiClientError } from '../../lib/apiClient';
import { formatKES } from '../../shared/domain';
import type { LiveProjectBudgetBreakdown, ProjectRecord, SimulatedPaymentRecord } from '../../shared/types';
import { ProjectBudgetD3Chart } from './ProjectBudgetD3Chart';

interface ProjectBudgetTrackerProps {
  project: ProjectRecord;
  budget: LiveProjectBudgetBreakdown | null;
  loading: boolean;
  onMilestoneRecorded: (nextBudget: LiveProjectBudgetBreakdown, updatedProject: ProjectRecord) => void;
}

export function ProjectBudgetTracker({
  project,
  budget,
  loading,
  onMilestoneRecorded,
}: ProjectBudgetTrackerProps) {
  const [showLogForm, setShowLogForm] = useState(false);
  const [milestoneLabel, setMilestoneLabel] = useState(`${project.currentStage} stage progress payout`);
  const [amountKes, setAmountKes] = useState(145000);
  const [method, setMethod] = useState<SimulatedPaymentRecord['method']>('M-Pesa (Simulated Daraja)');
  const [phoneOrAccount, setPhoneOrAccount] = useState('0712 345 678');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLogMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiClient.projects.recordMilestonePayment(project.id, {
        stageName: project.currentStage,
        milestoneLabel,
        amountKes: Number(amountKes),
        method,
        phoneOrAccount,
      });
      onMilestoneRecorded(res.data.budget, res.data.project);
      setFeedback(
        `Milestone payment ${res.data.payment.referenceCode} confirmed (Simulated) — budget updated.`,
      );
      setShowLogForm(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to record milestone payment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !budget) {
    return (
      <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6">
        <div className="h-32 bg-white/70 rounded-md animate-pulse" />
      </div>
    );
  }

  const remainingPct = Math.max(0, 100 - budget.disbursedPct - budget.committedPct);

  return (
    <section className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 space-y-5" aria-label="Dynamic project budget tracker">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#245A45]">
            <TrendingUp className="w-4 h-4" />
            <span>Dynamic Budget Tracker · Live Quotes & Milestone Sync (Demo)</span>
          </div>
          <h3 className="font-display font-bold text-lg text-[#202B28] mt-0.5">
            Project Budget Utilization ({budget.utilizationPct}% allocated)
          </h3>
          <p className="text-xs text-[#202B28]/65">
            Automatically updates whenever supplier quotations are accepted or milestone payments are confirmed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMilestoneLabel(`${project.currentStage} stage milestone`);
            setShowLogForm((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          {showLogForm ? 'Close Milestone Form' : 'Record Milestone Payment (Sim)'}
        </button>
      </div>

      {feedback && (
        <div className="bg-white border border-[#245A45]/35 rounded-md px-4 py-2.5 text-xs text-[#245A45] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Segmented Visual Allocation Bar */}
      <div className="bg-white border border-[#E2E6E0] rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#202B28]">Budget Allocation Breakdown</span>
          <span className="font-mono tabular-nums font-semibold text-[#202B28]">
            {formatKES(budget.totalCommittedAndSpentKes)} of {formatKES(budget.estimatedBudgetKes)}
          </span>
        </div>

        <div
          className="w-full h-3.5 bg-[#E2E6E0] rounded-sm overflow-hidden flex"
          role="img"
          aria-label={`Disbursed ${budget.disbursedPct}%, Accepted quotes committed ${budget.committedPct}%, Remaining ${remainingPct}%`}
        >
          {budget.disbursedPct > 0 && (
            <div
              className="bg-[#245A45] h-full transition-all duration-300"
              style={{ width: `${budget.disbursedPct}%` }}
              title={`Disbursed & Baseline: ${budget.disbursedPct}%`}
            />
          )}
          {budget.committedPct > 0 && (
            <div
              className="bg-[#E97936] h-full transition-all duration-300"
              style={{ width: `${budget.committedPct}%` }}
              title={`Accepted Quotes Committed: ${budget.committedPct}%`}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#202B28]/75">
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <span className="w-2.5 h-2.5 bg-[#245A45] inline-block rounded-[2px]" aria-hidden="true" />
            Disbursed & Baseline: {formatKES(budget.baselineRecordedKes + budget.milestonePaymentsDisbursedKes)}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <span className="w-2.5 h-2.5 bg-[#E97936] inline-block rounded-[2px]" aria-hidden="true" />
            Accepted Quotes: {formatKES(budget.acceptedQuotesCommittedKes)}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <span className="w-2.5 h-2.5 bg-[#E2E6E0] inline-block rounded-[2px]" aria-hidden="true" />
            Remaining: {formatKES(budget.remainingKes)}
          </span>
        </div>
      </div>

      {/* D3 Comparative Bar Chart: Estimated vs. Quotes & Actual */}
      <ProjectBudgetD3Chart budget={budget} />

      {/* 4 KPI Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
          <div className="text-xs text-[#202B28]/65">Estimated Budget</div>
          <div className="font-mono font-bold text-lg text-[#202B28] mt-1 tabular-nums">
            {formatKES(budget.estimatedBudgetKes)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
          <div className="text-xs text-[#202B28]/65">Accepted Quotes Committed</div>
          <div className="font-mono font-bold text-lg text-[#E97936] mt-1 tabular-nums">
            {formatKES(budget.acceptedQuotesCommittedKes)}
          </div>
          <div className="text-[11px] text-[#202B28]/55 mt-0.5 font-mono tabular-nums">
            {budget.contributingQuotes.length} accepted quote(s)
          </div>
        </div>
        <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
          <div className="text-xs text-[#202B28]/65">Milestone Payments (Sim)</div>
          <div className="font-mono font-bold text-lg text-[#245A45] mt-1 tabular-nums">
            {formatKES(budget.milestonePaymentsDisbursedKes)}
          </div>
          <div className="text-[11px] text-[#202B28]/55 mt-0.5 font-mono tabular-nums">
            {budget.contributingPayments.length} confirmed payout(s)
          </div>
        </div>
        <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
          <div className="text-xs text-[#202B28]/65">Remaining Headroom</div>
          <div
            className={`font-mono font-bold text-lg mt-1 tabular-nums ${
              budget.isOverBudget ? 'text-red-700' : 'text-[#245A45]'
            }`}
          >
            {formatKES(budget.remainingKes)}
          </div>
        </div>
      </div>

      {/* Quick Simulated Milestone Payment Drawer */}
      {showLogForm && (
        <form onSubmit={handleLogMilestone} className="bg-white border border-[#245A45] rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#202B28]">
              <CreditCard className="w-4 h-4 text-[#245A45]" />
              <span>Record Simulated Milestone Payment ({project.currentStage})</span>
            </div>
            <span className="text-[11px] text-[#202B28]/60">No real money collected</span>
          </div>

          {error && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="ms-label" className="block text-xs font-semibold mb-1">Milestone Description *</label>
              <input
                id="ms-label"
                required
                value={milestoneLabel}
                onChange={(e) => setMilestoneLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="ms-amount" className="block text-xs font-semibold mb-1">Amount (KES) *</label>
              <input
                id="ms-amount"
                type="number"
                min={100}
                required
                value={amountKes}
                onChange={(e) => setAmountKes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="ms-method" className="block text-xs font-semibold mb-1">Channel (Simulated)</label>
              <select
                id="ms-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as SimulatedPaymentRecord['method'])}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                <option value="M-Pesa (Simulated Daraja)">M-Pesa (Simulated Daraja)</option>
                <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
                <option value="Card (Demo)">Card (Demo)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ms-phone" className="block text-xs font-semibold mb-1">M-Pesa / Account Ref *</label>
              <input
                id="ms-phone"
                required
                value={phoneOrAccount}
                onChange={(e) => setPhoneOrAccount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div className="sm:col-span-2 flex items-end justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#E97936] hover:bg-[#D46726] disabled:opacity-60 text-white text-xs font-semibold rounded-md whitespace-nowrap"
              >
                {submitting ? 'Confirming...' : 'Confirm Milestone Payment (Sim)'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Dynamic Contributing Ledger */}
      {(budget.contributingQuotes.length > 0 || budget.contributingPayments.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#202B28]">Accepted Quotations Linked</span>
              <Link to="/quotes" className="text-xs font-semibold text-[#245A45] hover:underline">
                Manage Quotes →
              </Link>
            </div>
            {budget.contributingQuotes.length === 0 ? (
              <p className="text-xs text-[#202B28]/60">Accept a supplier offer in Quotes to track it here.</p>
            ) : (
              <ul className="divide-y divide-[#F2F4F1] text-xs">
                {budget.contributingQuotes.slice(0, 4).map((q) => (
                  <li key={q.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-[#202B28] truncate">{q.productOrService}</div>
                      <div className="text-[#202B28]/60 truncate">{q.businessName}</div>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#E97936] shrink-0">
                      {formatKES(q.totalLandedKes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#202B28]">Confirmed Milestone Payouts (Demo)</span>
              <Link to="/payments" className="text-xs font-semibold text-[#245A45] hover:underline">
                Payments Ledger →
              </Link>
            </div>
            {budget.contributingPayments.length === 0 ? (
              <p className="text-xs text-[#202B28]/60">No simulated milestone payouts confirmed yet.</p>
            ) : (
              <ul className="divide-y divide-[#F2F4F1] text-xs">
                {budget.contributingPayments.slice(0, 4).map((p) => (
                  <li key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-[#202B28] truncate">{p.purpose}</div>
                      <div className="font-mono text-[#202B28]/60">{p.referenceCode}</div>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#245A45] shrink-0">
                      {formatKES(p.totalKes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
