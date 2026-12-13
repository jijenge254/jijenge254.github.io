import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, FileText, Lock, Scale, ShieldCheck } from 'lucide-react';
import { getVerificationExplainer } from '../shared/domain';
import type { VerificationStatus } from '../shared/types';

type PolicyTab = 'terms' | 'privacy' | 'trust' | 'security';

const VERIFICATION_LEVELS: VerificationStatus[] = [
  'phone_verified',
  'business_reviewed',
  'identity_reviewed',
  'credential_checked',
  'reference_checked',
  'demo_profile',
];

export function LegalPoliciesPage() {
  const { hash, pathname } = useLocation();
  const [activeTab, setActiveTab] = useState<PolicyTab>('terms');

  useEffect(() => {
    if (pathname === '/privacy' || hash === '#privacy') {
      setActiveTab('privacy');
    } else if (hash === '#trust') {
      setActiveTab('trust');
    } else if (hash === '#security' || hash === '#compliance') {
      setActiveTab('security');
    } else {
      setActiveTab('terms');
    }
  }, [hash, pathname]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[#E2E6E0] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#245A45] mb-1">
            Governance, Compliance & Marketplace Policies
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
            Terms, Privacy, Security & Compliance
          </h1>
          <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
            Clear governance rules explaining user conduct standards, dispute resolution pathways, data privacy safeguards under Kenya DPA (2019), and honest verification limits.
          </p>
        </div>
        <Link
          to="/marketplace"
          className="px-4 py-2 bg-[#F2F4F1] hover:bg-[#E7EBE5] text-xs font-semibold text-[#202B28] rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          Back to Marketplace
        </Link>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'terms', label: 'Terms of Service', icon: FileText },
            { id: 'privacy', label: 'Privacy & Kenya DPA', icon: Lock },
            { id: 'trust', label: 'Trust & Verification', icon: ShieldCheck },
            { id: 'security', label: 'Security & Compliance', icon: Scale },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#245A45] text-white'
                  : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TERMS OF SERVICE */}
      {activeTab === 'terms' && (
        <section id="terms" className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-5 text-sm text-[#202B28]/85 leading-relaxed">
          <div className="flex items-center justify-between border-b border-[#F2F4F1] pb-3">
            <h2 className="font-display font-bold text-xl text-[#202B28]">1. Terms of Service</h2>
            <span className="text-xs font-mono text-[#202B28]/60">Effective Prototype Edition · 2026</span>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              1.1 Platform Role & Marketplace Boundaries
            </h3>
            <p>
              Jijenge is a digital construction marketplace and project coordination platform connecting buyers, hardware suppliers, skilled fundis, engineers, equipment yards, and logistics partners across Kenya. Jijenge does not manufacture building materials, employ listed tradespeople, or act as a statutory engineering regulator. Contracts, deliveries, warranties, and site workmanship remain between the transacting parties.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              1.2 Indicative Pricing vs. Formal Quotations
            </h3>
            <p>
              Product prices displayed in the marketplace catalogue are indicative KES guides updated by suppliers and do not constitute binding offers for bulk or site-delivered orders. Binding pricing, delivery charges, offloading terms, and validity periods are established exclusively through submitted supplier quotations in response to a Request for Quote (RFQ).
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              1.3 Acceptable Conduct & Moderation Authority
            </h3>
            <p>
              Suppliers and professionals must represent stock availability, unit specifications, county coverage, and credentials accurately. Jijenge administrators reserve the right to pause misleading listings, downgrade unverified claims, or suspend accounts via the Admin Governance Portal whenever user reports or audit reviews identify policy violations.
            </p>
          </div>

          <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 text-xs text-[#202B28]/80">
            <strong>Prototype Notice:</strong> All profiles, prices, quotation workflows, and M-Pesa Daraja payment references shown in this environment are demonstration workflows for product evaluation. No real funds are collected or settled.
          </div>
        </section>
      )}

      {/* PRIVACY POLICY */}
      {activeTab === 'privacy' && (
        <section id="privacy" className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-5 text-sm text-[#202B28]/85 leading-relaxed">
          <div className="flex items-center justify-between border-b border-[#F2F4F1] pb-3">
            <h2 className="font-display font-bold text-xl text-[#202B28]">2. Privacy & Data Protection Policy</h2>
            <span className="text-xs font-mono text-[#245A45]">Kenya DPA 2019 Aligned</span>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              2.1 Purpose Limitation & Contact Privacy
            </h3>
            <p>
              In line with the Kenya Data Protection Act (2019), Jijenge collects only the information necessary to coordinate procurement, project workspaces, and service enquiries (name, email, phone number, county, and optional business/trade details).
            </p>
            <p>
              <strong>Anti-Spam RFQ Rule:</strong> Buyer phone numbers and site details are never broadcast publicly or blasted to all hardware sellers. Every quote request requires explicit consent and routes privately to at most four relevant, category- and county-matched providers (or the specific provider chosen in Quick Quote).
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              2.2 Multi-Tenant Project & Quote Isolation
            </h3>
            <p>
              Private project workspaces, live budget trackers, and quotation comparisons are restricted strictly to the owning account, matched RFQ participants, and authorised platform administrators via server-side ownership checks.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              2.3 Consent Records & Retention
            </h3>
            <p>
              Account onboarding and quote submission record explicit consent timestamps. Users may request data correction, export, or removal through platform governance channels.
            </p>
          </div>
        </section>
      )}

      {/* TRUST & VERIFICATION TRANSPARENCY */}
      {activeTab === 'trust' && (
        <section id="trust" className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-5">
          <div className="border-b border-[#F2F4F1] pb-3">
            <h2 className="font-display font-bold text-xl text-[#202B28]">
              3. Trust & Verification Transparency
            </h2>
            <p className="text-sm text-[#202B28]/75 mt-1">
              Verification labels on Jijenge state both what evidence was checked and what the badge does <strong>not</strong> guarantee.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VERIFICATION_LEVELS.map((level) => {
              const info = getVerificationExplainer(level);
              return (
                <div key={level} className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 space-y-2">
                  <div className="text-xs font-mono font-semibold text-[#245A45]">{level}</div>
                  <div className="font-display font-bold text-sm text-[#202B28]">{info.label}</div>
                  <p className="text-xs text-[#202B28]/80">
                    <strong>Checked:</strong> {info.evidenceChecked}
                  </p>
                  <p className="text-xs text-[#202B28]/70">
                    <strong>Limitation:</strong> {info.whatItDoesNotMean}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECURITY & COMPLIANCE */}
      {activeTab === 'security' && (
        <section
          id="security"
          data-testid="security-compliance-section"
          className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-7 text-sm text-[#202B28]/85 leading-relaxed"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F2F4F1] pb-4">
            <div>
              <h2 className="font-display font-bold text-xl text-[#202B28]">
                4. Security & Compliance Framework
              </h2>
              <p className="text-xs text-[#202B28]/70 mt-1">
                Platform conduct rules, transparent dispute resolution procedures, Kenya Data Protection Act privacy commitments, and technical safeguards.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#245A45] shrink-0">
              Governance v1.2 · Audited
            </span>
          </div>

          {/* 4.1 User Conduct */}
          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              4.1 User Conduct & Marketplace Standards
            </h3>
            <p>
              All buyers, hardware suppliers, skilled fundis, professionals, and equipment partners agree to uphold truthful and respectful conduct across every interaction on Jijenge:
            </p>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <li className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#202B28] block">Accurate Pricing, Gauges & Stock</strong>
                  <span className="text-[#202B28]/75">
                    Suppliers must list genuine KES unit prices, material specifications (such as cement grade and steel bar diameter), and realistic delivery lead times.
                  </span>
                </div>
              </li>
              <li className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#202B28] block">Honest Credentials & Licensing</strong>
                  <span className="text-[#202B28]/75">
                    Professionals and contractors may only submit authentic NCA, NITA, or portfolio records. Falsified certificates trigger immediate badge revocation.
                  </span>
                </div>
              </li>
              <li className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#202B28] block">Zero Contact Harvesting or Spam</strong>
                  <span className="text-[#202B28]/75">
                    Scraping supplier numbers, sending unsolicited promotional blasts, or sharing buyer phone numbers outside matched RFQs is strictly prohibited.
                  </span>
                </div>
              </li>
              <li className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#202B28] block">No Fee Circumvention or Misrepresentation</strong>
                  <span className="text-[#202B28]/75">
                    Users may not impersonate Jijenge moderation staff, fabricate job postings, or demand unauthorised upfront recruitment fees from workers.
                  </span>
                </div>
              </li>
            </ul>
          </div>

          {/* 4.2 Dispute Resolution Process */}
          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              4.2 Dispute Resolution Process
            </h3>
            <p>
              Because construction contracts and site deliveries occur directly between buyers and providers, Jijenge operates a structured 3-stage resolution workflow supported by immutable quotation and audit logs:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
                <div className="font-mono font-semibold text-[#E97936]">Stage 01 · Direct Resolution</div>
                <div className="font-display font-bold text-sm text-[#202B28]">Platform Inbox & Quote Record</div>
                <p className="text-[#202B28]/75">
                  Parties review the written RFQ specifications, unit rates, and delivery terms inside the Jijenge Platform Inbox to resolve quantity, schedule, or offloading discrepancies within 48 hours.
                </p>
              </div>
              <div className="border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
                <div className="font-mono font-semibold text-[#245A45]">Stage 02 · Moderation Audit</div>
                <div className="font-display font-bold text-sm text-[#202B28]">Admin Governance Review</div>
                <p className="text-[#202B28]/75">
                  If unresolved, either party files a report to the Jijenge Moderation Desk. Administrators inspect timestamped audit logs, pause non-compliant listings, and review verification status.
                </p>
              </div>
              <div className="border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
                <div className="font-mono font-semibold text-[#202B28]/70">Stage 03 · External Mediation</div>
                <div className="font-display font-bold text-sm text-[#202B28]">Statutory & Contractual Remedies</div>
                <p className="text-[#202B28]/75">
                  Where material financial or workmanship claims persist, Jijenge provides an export of platform correspondence and quote timestamps for independent mediation or Kenyan courts.
                </p>
              </div>
            </div>
          </div>

          {/* 4.3 Data Privacy Compliance */}
          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              4.3 Data Privacy & Kenya Data Protection Act (2019) Compliance
            </h3>
            <p>
              Jijenge enforces privacy-by-design across all procurement and project management flows:
            </p>
            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 space-y-2 text-xs text-[#202B28]/80">
              <p>
                <strong>1. Explicit Consent & Timestamping:</strong> Registration and quote requests require affirmative consent checkboxes and store verifiable consent timestamps audited in the governance registry.
              </p>
              <p>
                <strong>2. Max-4 Supplier Routing Limit:</strong> Buyer contact preferences are shared strictly with selected or top category/county matches (maximum 4 businesses per RFQ), never exposed on public feeds.
              </p>
              <p>
                <strong>3. Data Subject Rights:</strong> Users may inspect stored profile records, withdraw WhatsApp handoff opt-in, or request account correction and erasure at any time.
              </p>
            </div>
          </div>

          {/* 4.4 Technical Security & Simulated Payments */}
          <div className="space-y-3">
            <h3 className="font-display font-semibold text-base text-[#202B28]">
              4.4 Technical Security & Simulated Payment Safeguards
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
                <div className="font-display font-bold text-sm text-[#202B28]">Session, RBAC & Audit Controls</div>
                <p className="text-[#202B28]/75">
                  API sessions use HMAC-SHA256 tokens with 24-hour expiration, constant-time signature comparison, auth rate limiting (60 req/min), strict Zod payload validation, IDOR project isolation, and immutable admin audit logs.
                </p>
              </div>
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
                <div className="font-display font-bold text-sm text-[#202B28]">Simulated Daraja M-Pesa Flows</div>
                <p className="text-[#202B28]/75">
                  All payment simulations, milestone disbursements, and subscription selections enforce idempotency keys and signed callback verification without collecting real funds.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
