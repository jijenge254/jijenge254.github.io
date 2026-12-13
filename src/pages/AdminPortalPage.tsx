import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  Lock,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/api-client';
import { useAuth } from '../context/AuthContext';
import { AdminAnalyticsDashboard } from '../components/admin/AdminAnalyticsDashboard';
import { formatKES } from '../shared/domain';
import type {
  AdminOverviewPayload,
  AuditLogCategory,
  ProductListing,
  VerificationStatus,
} from '../shared/types';

type AdminTab =
  | 'overview'
  | 'moderation'
  | 'businesses'
  | 'listings'
  | 'rfqs'
  | 'users'
  | 'audit';

const VERIFICATION_OPTIONS: Array<{ value: VerificationStatus; label: string }> = [
  { value: 'demo_profile', label: 'Illustrative demo listing' },
  { value: 'phone_verified', label: 'Contact information confirmed' },
  { value: 'identity_reviewed', label: 'Identity reviewed' },
  { value: 'business_reviewed', label: 'Business information submitted' },
  { value: 'credential_checked', label: 'Credentials reviewed' },
  { value: 'reference_checked', label: 'Work evidence reviewed' },
];

export function AdminPortalPage() {
  const { user, quickSignInDemo } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [auditFilter, setAuditFilter] = useState<'all' | 'sensitive' | AuditLogCategory>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAdmin = Boolean(user && (user.roles.includes('admin') || user.activeRole === 'admin'));

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.admin.getOverview();
      setOverview(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load admin governance overview.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleModerationDecision = async (id: string, decision: 'Approved' | 'Flagged / Paused') => {
    setBusyId(id);
    setBanner(null);
    try {
      await apiClient.admin.decideModeration(id, decision);
      setBanner(`Moderation item marked as ${decision}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update moderation decision.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProductStatusToggle = async (product: ProductListing) => {
    const nextStatus: ProductListing['availability'] =
      product.availability === 'Paused' ? 'In Stock' : 'Paused';
    setBusyId(product.id);
    setBanner(null);
    try {
      await apiClient.admin.updateProductStatus(product.id, nextStatus);
      setBanner(`Listing "${product.name}" status updated to ${nextStatus}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update listing status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBusinessVerificationChange = async (businessId: string, level: VerificationStatus) => {
    setBusyId(businessId);
    setBanner(null);
    try {
      await apiClient.admin.updateBusinessVerification(
        businessId,
        level,
        'Reviewed via Jijenge Admin Governance Console',
      );
      setBanner('Business verification tier updated across storefront and linked listings.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update business verification.');
    } finally {
      setBusyId(null);
    }
  };

  const q = searchTerm.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    if (!overview) return [];
    if (!q) return overview.products;
    return overview.products.filter((p) =>
      `${p.name} ${p.businessName} ${p.county} ${p.availability}`.toLowerCase().includes(q),
    );
  }, [overview, q]);

  const filteredAuditLogs = useMemo(() => {
    if (!overview) return [];
    return overview.auditLogs.filter((log) => {
      if (auditFilter === 'sensitive' && !log.sensitive) return false;
      if (
        auditFilter !== 'all' &&
        auditFilter !== 'sensitive' &&
        (log.category ?? 'system') !== auditFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${log.action} ${log.target} ${log.actor} ${log.detail ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [overview, q, auditFilter]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E2E6E0] rounded-md p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-[#245A45] mx-auto" />
          <h1 className="font-display font-bold text-2xl text-[#202B28]">
            Jijenge Admin & Governance Portal
          </h1>
          <p className="text-sm text-[#202B28]/70 max-w-lg mx-auto">
            Administrative tools are protected by role-based access control. Sign in with an authorised administrator account to inspect moderation queues, storefront verifications, listings, and security audit logs.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => quickSignInDemo('admin@demo.jijenge.co.ke')}
              className="px-5 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
            >
              Sign In as Demo Platform Admin
            </button>
            <Link
              to="/auth/sign-in"
              className="px-5 py-2.5 border border-[#D7DDD5] hover:bg-[#F2F4F1] text-sm font-semibold rounded-md"
            >
              Standard Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-red-200 rounded-md p-8 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display font-bold text-xl text-[#202B28]">
                403 · Administrative Role Required
              </h1>
              <p className="text-sm text-[#202B28]/75 mt-1">
                You are currently signed in as <strong>{user.name}</strong> ({user.activeRole}). Standard user accounts cannot escalate privileges or access platform-wide governance data.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => quickSignInDemo('admin@demo.jijenge.co.ke')}
              className="px-4 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md"
            >
              Switch to Demo Admin Persona
            </button>
            <Link
              to="/jijenge/buyer"
              className="px-4 py-2 border border-[#D7DDD5] text-xs font-semibold rounded-md hover:bg-[#F2F4F1]"
            >
              Return to My Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-[#202B28] text-white rounded-md p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7DD3AF]">
            <ShieldCheck className="w-4 h-4" />
            <span>Platform Trust, Security & Operations Portal</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl mt-1">
            Jijenge Admin Governance Console
          </h1>
          <p className="text-xs text-white/70 mt-1">
            Operator: <span className="font-mono">{user.email}</span> · RBAC & Audit Logging Active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-md"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh State
          </button>
          <Link
            to="/legal"
            className="px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-md"
          >
            Policies & Legal
          </Link>
          <Link
            to="/jijenge/buyer"
            className="px-3.5 py-2 bg-[#E97936] hover:bg-[#D46726] text-white text-xs font-semibold rounded-md"
          >
            Buyer Portal
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-3.5 text-xs flex items-center gap-2" role="alert">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {banner && (
        <div className="bg-[#F2F4F1] border border-[#245A45]/35 text-[#245A45] rounded-md p-3.5 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* KPI Metrics */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">Registered Users</div>
            <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">
              {overview.metrics.totalUsers}
            </div>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">Businesses</div>
            <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">
              {overview.metrics.totalBusinesses}
            </div>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">Product Listings</div>
            <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">
              {overview.metrics.totalProducts}
            </div>
            <div className="text-[11px] text-[#202B28]/55 font-mono tabular-nums">
              {overview.metrics.pausedProducts} paused
            </div>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">RFQs / Quotations</div>
            <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">
              {overview.metrics.totalQuoteRequests} / {overview.metrics.totalQuotations}
            </div>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">Pending Reviews</div>
            <div
              className={`font-mono font-bold text-2xl mt-1 tabular-nums ${
                overview.metrics.pendingModerationCount > 0 ? 'text-[#E97936]' : 'text-[#245A45]'
              }`}
            >
              {overview.metrics.pendingModerationCount}
            </div>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
            <div className="text-[11px] text-[#202B28]/65">Confirmed Sim Volume</div>
            <div className="font-mono font-bold text-lg text-[#245A45] mt-1.5 tabular-nums">
              {formatKES(overview.metrics.confirmedPaymentsVolumeKes)}
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-[#E2E6E0] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'overview', label: 'Overview & Security', icon: ShieldCheck },
              { id: 'moderation', label: `Moderation (${overview?.moderationQueue.length ?? 0})`, icon: AlertTriangle },
              { id: 'businesses', label: `Businesses (${overview?.businesses.length ?? 0})`, icon: Building2 },
              { id: 'listings', label: `Listings (${overview?.products.length ?? 0})`, icon: Package },
              { id: 'rfqs', label: `RFQs (${overview?.quoteRequests.length ?? 0})`, icon: ClipboardList },
              { id: 'users', label: `Users & Consent (${overview?.users.length ?? 0})`, icon: Users },
              { id: 'audit', label: `Audit Trail (${overview?.auditLogs.length ?? 0})`, icon: FileText },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap ${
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
      </div>

      {!overview && loading ? (
        <div className="h-64 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md animate-pulse" />
      ) : !overview ? null : (
        <>
          {/* TAB 1: OVERVIEW, D3 ANALYTICS & SECURITY POSTURE */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <AdminAnalyticsDashboard analytics={overview.analytics} />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
                  <h2 className="font-display font-bold text-lg text-[#202B28]">
                    Active Platform Security Controls
                  </h2>
                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        title: 'Strict Multi-Tenant & Role-Scoped Portals',
                        detail: 'Dedicated /jijenge/admin, /jijenge/supplier/:id, /jijenge/buyer, /jijenge/pro, and /jijenge/partner routes enforce ownership & competitor quote hiding.',
                        ok: overview.securityStatus.rbacEnforced,
                      },
                      {
                        title: 'Salted Scrypt Password Hashing & Ephemeral Secrets',
                        detail: 'Per-user 16-byte salted scrypt digests compared via crypto.timingSafeEqual; in-memory Bearer tokens.',
                        ok: overview.securityStatus.hmacTokenExpiryHours > 0,
                      },
                      {
                        title: 'Auth Endpoint Rate Limiting & HTTP Headers',
                        detail: 'Login/registration throttled (60 req/min); nosniff, SAMEORIGIN & Referrer-Policy enforced.',
                        ok: overview.securityStatus.rateLimitingActive,
                      },
                      {
                        title: 'PostgreSQL RLS & Mass-Scale Indexing (Migration 002)',
                        detail: 'user_sessions revocation, rfq_matched_businesses, conversation_participants & composite county/category indexes.',
                        ok: overview.securityStatus.privacyConsentEnforced,
                      },
                      {
                        title: 'Signed Simulated Payment Callbacks & Idempotency',
                        detail: 'Payment webhooks enforce signature verification and deduplicate idempotency keys.',
                        ok: overview.securityStatus.paymentWebhookSigned,
                      },
                    ].map((item) => (
                      <div key={item.title} className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#202B28]">{item.title}</div>
                          <p className="text-[#202B28]/70 mt-0.5">{item.detail}</p>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-[#245A45] shrink-0">
                          {item.ok ? 'ACTIVE' : 'CHECK'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg text-[#202B28]">
                      Recent Moderation & System Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('moderation')}
                      className="text-xs font-semibold text-[#245A45] hover:underline"
                    >
                      Open Moderation Queue →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {overview.moderationQueue.slice(0, 3).map((item) => (
                      <div key={item.id} className="p-3 bg-[#F2F4F1] rounded-md flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-mono font-semibold text-[#245A45]">
                            {item.targetType.toUpperCase()} · {item.status}
                          </div>
                          <div className="font-semibold text-[#202B28]">{item.targetName}</div>
                          <div className="text-[#202B28]/70">{item.reason}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('moderation')}
                          className="px-3 py-1.5 bg-white border border-[#D7DDD5] font-semibold rounded-md shrink-0"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#F2F4F1]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#202B28]">Latest Audit Entries</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('audit')}
                        className="text-xs font-semibold text-[#245A45] hover:underline"
                      >
                        Full Audit Trail →
                      </button>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {overview.auditLogs.slice(0, 4).map((log) => (
                        <li key={log.id} className="flex items-center justify-between gap-2 text-[#202B28]/75">
                          <span className="truncate">
                            <strong className="font-mono text-[#245A45]">{log.action}</strong> · {log.target}
                          </span>
                          <span className="font-mono text-[11px] shrink-0">{log.createdAt.slice(0, 10)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MODERATION QUEUE */}
          {activeTab === 'moderation' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <h2 className="font-display font-bold text-lg text-[#202B28]">
                Moderation & Verification Queue
              </h2>
              {overview.moderationQueue.length === 0 ? (
                <p className="text-sm text-[#202B28]/65">No moderation items currently queued.</p>
              ) : (
                <div className="space-y-3">
                  {overview.moderationQueue.map((item) => (
                    <div key={item.id} className="border border-[#E2E6E0] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-xs font-mono font-semibold text-[#245A45]">
                          {item.targetType.toUpperCase()} · {item.status} · {item.submittedAt.slice(0, 10)}
                        </div>
                        <div className="font-display font-semibold text-base text-[#202B28]">{item.targetName}</div>
                        <div className="text-xs text-[#202B28]/75">{item.reason}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleModerationDecision(item.id, 'Approved')}
                          className="px-3.5 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md disabled:opacity-60"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleModerationDecision(item.id, 'Flagged / Paused')}
                          className="px-3.5 py-2 bg-[#F2F4F1] hover:bg-[#E7EBE5] text-[#202B28] text-xs font-semibold rounded-md disabled:opacity-60"
                        >
                          Flag / Pause
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BUSINESSES & TRUST */}
          {activeTab === 'businesses' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <div>
                <h2 className="font-display font-bold text-lg text-[#202B28]">
                  Business Storefronts & Verification Governance
                </h2>
                <p className="text-xs text-[#202B28]/65 mt-0.5">
                  Updating a storefront’s verification tier immediately updates its verification explanation and synced marketplace listings.
                </p>
              </div>
              <div className="divide-y divide-[#E2E6E0]">
                {overview.businesses.map((biz) => {
                  const currentLevel = biz.verificationChecks[0]?.level ?? 'demo_profile';
                  return (
                    <div key={biz.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-mono text-[#245A45] font-semibold">
                          {biz.subscriptionTier} Plan · {biz.county}
                        </div>
                        <div className="font-display font-semibold text-base text-[#202B28]">{biz.name}</div>
                        <div className="text-xs text-[#202B28]/70 mt-0.5">
                          Current check: {biz.verificationChecks[0]?.label ?? 'Demo profile'}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor={`verify-${biz.id}`} className="text-xs font-semibold text-[#202B28]/70">
                          Verification Tier:
                        </label>
                        <select
                          id={`verify-${biz.id}`}
                          value={currentLevel}
                          disabled={busyId === biz.id}
                          onChange={(e) => handleBusinessVerificationChange(biz.id, e.target.value as VerificationStatus)}
                          className="px-3 py-1.5 text-xs border border-[#D7DDD5] rounded-md bg-white"
                        >
                          {VERIFICATION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                        <Link
                          to={`/businesses/${biz.slug}`}
                          className="px-3 py-1.5 bg-[#F2F4F1] text-xs font-semibold rounded-md hover:bg-[#E7EBE5]"
                        >
                          Inspect Storefront
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: LISTINGS CONTROL */}
          {activeTab === 'listings' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#202B28]">
                  Marketplace Product Listings ({filteredProducts.length})
                </h2>
                <div className="flex items-center gap-2 bg-white border border-[#D7DDD5] rounded-md px-3 py-1.5 max-w-xs w-full">
                  <Search className="w-3.5 h-3.5 text-[#202B28]/45" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter listings..."
                    className="text-xs w-full focus:outline-none"
                  />
                </div>
              </div>
              <div className="divide-y divide-[#E2E6E0]">
                {filteredProducts.map((prod) => (
                  <div key={prod.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#245A45]">
                        {prod.categoryName} · {prod.county} · Status: {prod.availability}
                      </div>
                      <div className="font-display font-semibold text-sm text-[#202B28]">{prod.name}</div>
                      <div className="text-xs text-[#202B28]/70 font-mono tabular-nums">
                        {prod.businessName} · {formatKES(prod.indicativePriceKes)} / {prod.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/products/${prod.slug}`}
                        className="px-3 py-1.5 border border-[#D7DDD5] text-xs font-semibold rounded-md hover:bg-[#F2F4F1]"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === prod.id}
                        onClick={() => handleProductStatusToggle(prod)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                          prod.availability === 'Paused'
                            ? 'bg-[#245A45] text-white'
                            : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
                        }`}
                      >
                        {prod.availability === 'Paused' ? 'Restore Listing' : 'Pause Listing'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: RFQs & QUOTATIONS */}
          {activeTab === 'rfqs' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <h2 className="font-display font-bold text-lg text-[#202B28]">
                Platform RFQ & Quotation Routing Oversight
              </h2>
              <div className="divide-y divide-[#E2E6E0]">
                {overview.quoteRequests.map((rfq) => (
                  <div key={rfq.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-[#245A45]">
                        {rfq.referenceCode} · {rfq.status}
                      </div>
                      <div className="text-sm font-semibold text-[#202B28]">
                        {rfq.itemNeeded} ({rfq.quantity} {rfq.unit})
                      </div>
                      <div className="text-[#202B28]/70 mt-0.5">
                        Buyer: {rfq.buyerName} · {rfq.town}, {rfq.county} · Matched to {rfq.matchedBusinessIds.length} supplier(s)
                      </div>
                    </div>
                    <div className="font-mono font-semibold tabular-nums text-[#202B28] shrink-0">
                      {rfq.quotationsCount} quotation(s)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: USERS & CONSENT REGISTRY */}
          {activeTab === 'users' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <h2 className="font-display font-bold text-lg text-[#202B28]">
                User Accounts, Roles & Privacy Consent Registry
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6E0] text-[#202B28]/65">
                      <th className="py-2 pr-4 font-semibold">User</th>
                      <th className="py-2 pr-4 font-semibold">County</th>
                      <th className="py-2 pr-4 font-semibold">Granted Roles</th>
                      <th className="py-2 pr-4 font-semibold">Active Role</th>
                      <th className="py-2 font-semibold">Consent Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F1]">
                    {overview.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-[#202B28]">{u.name}</div>
                          <div className="font-mono text-[#202B28]/65">{u.email}</div>
                        </td>
                        <td className="py-3 pr-4">{u.county}</td>
                        <td className="py-3 pr-4 font-mono">{u.roles.join(', ')}</td>
                        <td className="py-3 pr-4 font-mono font-semibold text-[#245A45]">{u.activeRole}</td>
                        <td className="py-3 font-mono tabular-nums text-[#202B28]/70">
                          {u.consentGivenAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: DETAILED ACTIVITY AUDIT TRAIL */}
          {activeTab === 'audit' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-5" data-testid="admin-audit-trail">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#F2F4F1] pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#202B28]">
                      Detailed Administrative & Security Audit Log ({filteredAuditLogs.length})
                    </h2>
                    <p className="text-xs text-[#202B28]/65 mt-0.5">
                      Tracks sensitive administrative actions—verification badge updates, product status changes, and moderation decisions—with full UTC timestamps.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-[#D7DDD5] rounded-md px-3 py-1.5 max-w-xs w-full">
                    <Search className="w-3.5 h-3.5 text-[#202B28]/45" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Filter audit trail..."
                      className="text-xs w-full focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Events' },
                      { id: 'sensitive', label: 'Sensitive Only' },
                      { id: 'verification', label: 'Verification Updates' },
                      { id: 'listing', label: 'Listing Status' },
                      { id: 'moderation', label: 'Moderation' },
                      { id: 'auth', label: 'Auth' },
                      { id: 'rfq', label: 'RFQs' },
                    ] as const
                  ).map((filterOption) => (
                    <button
                      key={filterOption.id}
                      type="button"
                      onClick={() => setAuditFilter(filterOption.id)}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                        auditFilter === filterOption.id
                          ? 'bg-[#202B28] text-white'
                          : 'bg-[#F2F4F1] text-[#202B28]/80 hover:bg-[#E7EBE5]'
                      }`}
                    >
                      {filterOption.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredAuditLogs.length === 0 ? (
                <p className="text-xs text-[#202B28]/65 py-6 text-center">
                  No audit entries match the current filter criteria.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {filteredAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`rounded-md p-4 border flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs ${
                        log.sensitive
                          ? 'bg-[#FFFBF8] border-[#E97936]/35'
                          : 'bg-[#F2F4F1] border-[#E2E6E0]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-[#245A45]">{log.action}</span>
                          {log.sensitive && (
                            <span className="font-mono text-[10px] font-semibold text-[#E97936] uppercase">
                              · Sensitive Admin Action
                            </span>
                          )}
                          {log.category && (
                            <span className="font-mono text-[10px] text-[#202B28]/60 uppercase">
                              · {log.category}
                            </span>
                          )}
                        </div>
                        <div className="font-display font-semibold text-sm text-[#202B28]">
                          {log.target}
                        </div>
                        {log.detail && (
                          <p className="text-[#202B28]/75">{log.detail}</p>
                        )}
                        <div className="text-[#202B28]/65">
                          Actor: <span className="font-mono text-[#202B28]">{log.actor}</span>
                        </div>
                      </div>

                      <div className="sm:text-right shrink-0 space-y-0.5">
                        <div className="font-mono font-semibold text-[#202B28] tabular-nums">
                          {log.createdAt.replace('T', ' ').slice(0, 19)} UTC
                        </div>
                        <div className="font-mono text-[10px] text-[#202B28]/55">
                          Event ID: {log.id}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
