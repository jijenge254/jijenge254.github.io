import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { apiClient, ApiClientError, type RfqWithQuotes } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { calculateQuotationLandedTotal, formatKES, getPortalPathForRole } from '../shared/domain';
import {
  KENYAN_COUNTIES,
  type BusinessStorefront,
  type ConversationThread,
  type EquipmentListing,
  type ModerationQueueItem,
  type ProductListing,
  type ProjectRecord,
  type ServiceEnquiry,
  type UserRole,
} from '../shared/types';

export function DashboardPage({
  enforcedPortalRole,
}: {
  enforcedPortalRole?: Exclude<UserRole, 'admin'>;
}) {
  const {
    user,
    ownedBusinesses,
    savedProductIds,
    notifications,
    markNotificationRead,
    quickSignInDemo,
    switchRole,
    signOut,
    refreshNotifications,
  } = useAuth();
  const navigate = useNavigate();
  const { businessId: routeBusinessId } = useParams<{ businessId?: string }>();

  const [activeTab, setActiveTab] = useState<'overview' | 'messages' | 'notifications'>('overview');
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [rfqs, setRfqs] = useState<RfqWithQuotes[]>([]);
  const [providerRfqs, setProviderRfqs] = useState<RfqWithQuotes[]>([]);
  const [providerProducts, setProviderProducts] = useState<ProductListing[]>([]);
  const [scopedBusiness, setScopedBusiness] = useState<BusinessStorefront | null>(null);
  const [tenantAccessError, setTenantAccessError] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<EquipmentListing[]>([]);
  const [enquiries, setEnquiries] = useState<ServiceEnquiry[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [adminQueue, setAdminQueue] = useState<ModerationQueueItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actor: string; action: string; target: string; createdAt: string }>>([]);

  // Supplier Quotation Modal
  const [quotingRfq, setQuotingRfq] = useState<RfqWithQuotes | null>(null);
  const [qUnitPrice, setQUnitPrice] = useState(755);
  const [qDeliveryCost, setQDeliveryCost] = useState(4000);
  const [qDeliveryDate, setQDeliveryDate] = useState('2026-12-03');
  const [qValidUntil, setQValidUntil] = useState('2026-12-12');
  const [qTerms, setQTerms] = useState('50% on dispatch, 50% upon site offloading count.');
  const [qNotes, setQNotes] = useState('');
  const [qError, setQError] = useState<string | null>(null);
  const [qSuccess, setQSuccess] = useState<string | null>(null);

  // Supplier Add Product Form
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState(950);
  const [pUnit, setPUnit] = useState<ProductListing['unit']>('Bags');
  const [pQty, setPQty] = useState(250);
  const [pCounty, setPCounty] = useState<string>('Nairobi');
  const [pDesc, setPDesc] = useState('');
  const [pError, setPError] = useState<string | null>(null);

  // Professional availability state (session interactive)
  const [proAvailability, setProAvailability] = useState('Available Now');

  const loadWorkspaceData = async () => {
    if (!user) return;
    setTenantAccessError(null);

    if (enforcedPortalRole && !user.roles.includes(enforcedPortalRole) && !user.roles.includes('admin')) {
      return;
    }

    try {
      const [projRes, rfqRes, eqRes, enqRes, convRes] = await Promise.all([
        apiClient.getProjects(),
        apiClient.getQuoteRequests(),
        apiClient.getEquipment(),
        apiClient.getEnquiries(),
        apiClient.getConversations(),
      ]);
      setProjects(projRes.data);
      setRfqs(rfqRes.data);
      setEquipment(eqRes.data);
      setEnquiries(enqRes.data);
      setConversations(convRes.data);
      if (convRes.data.length > 0 && !selectedConvId) {
        setSelectedConvId(convRes.data[0].id);
      }

      if (routeBusinessId) {
        try {
          const bizRes = await apiClient.provider.getBusinessById(routeBusinessId);
          setScopedBusiness(bizRes.data.business);
          setProviderProducts(bizRes.data.products);
        } catch (err) {
          setScopedBusiness(null);
          setProviderProducts([]);
          setTenantAccessError(
            err instanceof ApiClientError
              ? err.message
              : 'You cannot inspect another supplier’s private workspace.',
          );
        }
      } else if (
        user.roles.includes('supplier') ||
        user.roles.includes('service_partner') ||
        user.roles.includes('admin')
      ) {
        try {
          const [provRes, provProdRes] = await Promise.all([
            apiClient.getProviderQuoteRequests(),
            apiClient.provider.getProducts(),
          ]);
          setProviderRfqs(provRes.data);
          setProviderProducts(provProdRes.data);
          setScopedBusiness(ownedBusinesses[0] ?? null);
        } catch {
          setProviderRfqs([]);
          setProviderProducts([]);
        }
      }

      if (user.roles.includes('supplier') || user.roles.includes('service_partner') || user.roles.includes('admin')) {
        if (routeBusinessId) {
          try {
            const provRes = await apiClient.getProviderQuoteRequests();
            setProviderRfqs(provRes.data);
          } catch {
            setProviderRfqs([]);
          }
        }
      }

      if (user.roles.includes('admin') || user.activeRole === 'admin') {
        try {
          const admRes = await apiClient.getAdminReviewQueue();
          setAdminQueue(admRes.data.queue);
          setAuditLogs(admRes.data.auditLogs);
        } catch {
          setAdminQueue([]);
        }
      }
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [user, user?.activeRole, enforcedPortalRole, routeBusinessId]);

  const handleSubmitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotingRfq) return;
    setQError(null);
    try {
      await apiClient.submitQuotation(quotingRfq.id, {
        quoteRequestId: quotingRfq.id,
        productOrService: quotingRfq.itemNeeded,
        unitPriceKes: Number(qUnitPrice),
        quantity: quotingRfq.quantity,
        deliveryCostKes: Number(qDeliveryCost),
        estimatedDeliveryDate: qDeliveryDate,
        validUntil: qValidUntil,
        termsAndConditions: qTerms,
        notes: qNotes,
      });
      setQSuccess(`Quotation sent for ${quotingRfq.referenceCode}. Buyers can now compare it in Quotes.`);
      setQuotingRfq(null);
      await loadWorkspaceData();
      await refreshNotifications();
    } catch (err) {
      setQError(err instanceof ApiClientError ? err.message : 'Unable to submit quotation.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setPError(null);
    try {
      await apiClient.createProduct({
        name: pName,
        categoryId: 'cat-materials',
        description: pDesc,
        indicativePriceKes: Number(pPrice),
        unit: pUnit,
        availableQuantity: Number(pQty),
        minOrderQuantity: 10,
        county: pCounty,
        town: 'Depot',
        deliveryAvailable: true,
        deliveryLeadDays: '1–2 days',
      });
      setShowAddProduct(false);
      setPName('');
      setPDesc('');
      await loadWorkspaceData();
    } catch (err) {
      setPError(err instanceof ApiClientError ? err.message : 'Please complete all product fields.');
    }
  };

  const handleToggleProductPause = async (prod: ProductListing) => {
    const nextStatus = prod.availability === 'Paused' ? 'In Stock' : 'Paused';
    await apiClient.updateProduct(prod.id, { availability: nextStatus });
    await loadWorkspaceData();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !messageInput.trim()) return;
    await apiClient.sendMessage(selectedConvId, { body: messageInput.trim() });
    setMessageInput('');
    await loadWorkspaceData();
  };

  const handleAdminDecision = async (id: string, decision: 'Approved' | 'Flagged / Paused') => {
    await apiClient.decideModeration(id, decision);
    await loadWorkspaceData();
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
        <h1 className="font-display font-bold text-2xl text-[#202B28]">Sign in to access your Jijenge Dashboard</h1>
        <p className="text-sm text-[#202B28]/70">
          Choose a demonstration persona to explore Buyer, Supplier, Professional, Service Partner, or Admin workflows.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
            className="px-4 py-2.5 bg-[#245A45] text-white text-sm font-semibold rounded-md"
          >
            Enter Buyer Dashboard
          </button>
          <button
            type="button"
            onClick={() => quickSignInDemo('supplier@demo.jijenge.co.ke')}
            className="px-4 py-2.5 bg-[#E97936] text-white text-sm font-semibold rounded-md"
          >
            Enter Supplier Dashboard
          </button>
          <Link to="/auth/sign-in" className="px-4 py-2.5 border border-[#D7DDD5] text-sm font-semibold rounded-md">
            All Sign-In Options
          </Link>
        </div>
      </div>
    );
  }

  if (enforcedPortalRole && !user.roles.includes(enforcedPortalRole) && !user.roles.includes('admin')) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-red-200 rounded-md p-8 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display font-bold text-xl text-[#202B28]">
                403 · Role-Scoped Workspace Restricted
              </h1>
              <p className="text-sm text-[#202B28]/75 mt-1">
                You are signed in as <strong>{user.name}</strong> ({user.roles.join(', ')}). Accessing{' '}
                <span className="font-mono">{getPortalPathForRole(enforcedPortalRole)}</span> requires the{' '}
                <strong className="font-mono">{enforcedPortalRole}</strong> role.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={getPortalPathForRole(user.activeRole)}
              className="px-4 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md"
            >
              Open My Authorised Portal
            </Link>
            <Link
              to="/auth/sign-in"
              className="px-4 py-2 border border-[#D7DDD5] text-xs font-semibold rounded-md hover:bg-[#F2F4F1]"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (tenantAccessError) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-red-200 rounded-md p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Lock className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display font-bold text-xl text-[#202B28]">
                403 · Supplier Tenant Isolation Active
              </h1>
              <p className="text-sm text-[#202B28]/75 mt-1">{tenantAccessError}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/jijenge/supplier"
              className="px-4 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md"
            >
              Return to My Supplier Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeRole = enforcedPortalRole ?? user.activeRole;
  const activeConversation = conversations.find((c) => c.id === selectedConvId) ?? conversations[0] ?? null;
  const primaryBusiness = scopedBusiness ?? ownedBusinesses[0];
  const supplierProducts = primaryBusiness
    ? providerProducts.filter((p) => p.businessId === primaryBusiness.id)
    : providerProducts;
  const switchableRoles = user.roles.filter((r): r is Exclude<UserRole, 'admin'> => r !== 'admin');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Workspace Header */}
      <div className="bg-white border border-[#E2E6E0] rounded-md p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#245A45] capitalize">
            Dedicated Portal ({getPortalPathForRole(activeRole)}) · {activeRole.replace('_', ' ')} View
          </div>
          <h1 className="font-display font-bold text-2xl text-[#202B28] mt-0.5">{user.name}</h1>
          <div className="text-xs text-[#202B28]/65 mt-1">
            {user.email} · {user.county} · Granted roles: <span className="font-mono">{user.roles.join(', ')}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Authorised Role Switcher (only roles granted to this account) */}
          {switchableRoles.length > 1 && (
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-md">
              {switchableRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={async () => {
                    await switchRole(role);
                    navigate(getPortalPathForRole(role));
                  }}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm transition-colors capitalize whitespace-nowrap ${
                    activeRole === role ? 'bg-white text-[#202B28] shadow-xs' : 'text-[#202B28]/65 hover:text-[#202B28]'
                  }`}
                >
                  {role.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              signOut();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#202B28] border border-[#D7DDD5] hover:bg-[#F2F4F1] rounded-md"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E6E0] pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap ${
            activeTab === 'overview' ? 'bg-[#245A45] text-white' : 'bg-[#F2F4F1] text-[#202B28]'
          }`}
        >
          Workspace Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('messages')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'messages' ? 'bg-[#245A45] text-white' : 'bg-[#F2F4F1] text-[#202B28]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Messages ({conversations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap ${
            activeTab === 'notifications' ? 'bg-[#245A45] text-white' : 'bg-[#F2F4F1] text-[#202B28]'
          }`}
        >
          Notifications ({notifications.length})
        </button>
        <Link
          to="/payments"
          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5] whitespace-nowrap"
        >
          Payments & Plans
        </Link>
      </div>

      {qSuccess && (
        <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-4 flex items-center justify-between text-sm text-[#245A45]">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            {qSuccess}
          </span>
          <Link to="/quotes" className="text-xs font-semibold underline">
            Inspect Buyer Comparison →
          </Link>
        </div>
      )}

      {/* TAB: MESSAGES */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-[#E2E6E0] rounded-md overflow-hidden">
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E2E6E0] p-4 space-y-2">
            <div className="text-xs font-semibold text-[#202B28]/65 mb-2">
              Enquiry & Quote Threads (Simulated)
            </div>
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedConvId(conv.id)}
                className={`w-full text-left p-3 rounded-md border text-xs ${
                  activeConversation?.id === conv.id
                    ? 'bg-[#F2F4F1] border-[#245A45]'
                    : 'bg-white border-[#E2E6E0]'
                }`}
              >
                <div className="font-semibold text-[#202B28] line-clamp-1">{conv.subject}</div>
                <div className="text-[#202B28]/60 mt-0.5 truncate">{conv.participantNames.join(' · ')}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 p-5 flex flex-col justify-between min-h-[360px]">
            {activeConversation ? (
              <>
                <div className="space-y-4">
                  <div className="pb-3 border-b border-[#F2F4F1]">
                    <h2 className="font-display font-bold text-base text-[#202B28]">{activeConversation.subject}</h2>
                    <p className="text-[11px] text-[#202B28]/60">
                      Platform conversation log (not live WhatsApp messaging).
                    </p>
                  </div>
                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {activeConversation.messages.map((m) => (
                      <div key={m.id} className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 text-sm">
                        <div className="flex items-center justify-between text-xs text-[#202B28]/65 mb-1">
                          <span className="font-semibold text-[#202B28]">
                            {m.senderName} ({m.senderRoleLabel})
                          </span>
                          <span className="font-mono tabular-nums">{m.createdAt.slice(0, 10)}</span>
                        </div>
                        <p className="text-[#202B28]/85">{m.body}</p>
                        {m.relatedRefLabel && (
                          <div className="text-[11px] font-mono text-[#245A45] mt-1">Ref: {m.relatedRefLabel}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSendMessage} className="mt-4 pt-3 border-t border-[#E2E6E0] flex gap-2">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Write a reply regarding specifications, delivery, or terms..."
                    className="flex-1 px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </form>
              </>
            ) : (
              <p className="text-sm text-[#202B28]/60">Select a conversation thread.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-[#202B28]">Account Notifications</h2>
          {notifications.length === 0 ? (
            <p className="text-sm text-[#202B28]/65">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-[#E2E6E0]">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#202B28]">{n.title}</div>
                    <div className="text-xs text-[#202B28]/70 mt-0.5">{n.body}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="text-xs font-semibold text-[#245A45] hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                    <Link to={n.linkTo} className="px-3 py-1.5 bg-[#F2F4F1] text-xs font-semibold rounded-md">
                      Open
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: ROLE-SPECIFIC OVERVIEW */}
      {activeTab === 'overview' && (
        <>
          {/* BUYER VIEW */}
          {activeRole === 'buyer' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
                  <div className="text-xs text-[#202B28]/65">Active Projects</div>
                  <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">{projects.length}</div>
                </div>
                <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
                  <div className="text-xs text-[#202B28]/65">Quote Requests</div>
                  <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">{rfqs.length}</div>
                </div>
                <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
                  <div className="text-xs text-[#202B28]/65">Saved Products</div>
                  <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">{savedProductIds.length}</div>
                </div>
                <div className="bg-white border border-[#E2E6E0] rounded-md p-4">
                  <div className="text-xs text-[#202B28]/65">Enquiries Sent</div>
                  <div className="font-mono font-bold text-2xl text-[#202B28] mt-1 tabular-nums">{enquiries.length}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-base text-[#202B28]">My Quote Requests & Quotations</h2>
                    <Link to="/quotes" className="text-xs font-semibold text-[#245A45] hover:underline">
                      Compare All →
                    </Link>
                  </div>
                  {rfqs.slice(0, 4).map((r) => (
                    <div key={r.id} className="p-3.5 bg-[#F2F4F1] rounded-md flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#245A45]">{r.referenceCode}</div>
                        <div className="text-sm font-semibold text-[#202B28]">{r.itemNeeded}</div>
                        <div className="text-xs text-[#202B28]/70 tabular-nums">
                          {r.quantity} {r.unit} · {r.quotations.length} quotes received
                        </div>
                      </div>
                      <Link to="/quotes" className="px-3 py-1.5 bg-white border border-[#D7DDD5] text-xs font-semibold rounded-md">
                        Compare
                      </Link>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-base text-[#202B28]">My Construction Projects</h2>
                    <Link to="/projects" className="text-xs font-semibold text-[#245A45] hover:underline">
                      Open Projects →
                    </Link>
                  </div>
                  {projects.map((p) => (
                    <div key={p.id} className="p-3.5 bg-[#F2F4F1] rounded-md flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#245A45] font-semibold">{p.currentStage}</div>
                        <div className="text-sm font-semibold text-[#202B28]">{p.name}</div>
                        <div className="text-xs text-[#202B28]/70 tabular-nums">
                          Est. Budget: {formatKES(p.estimatedBudgetKes)} · {p.county}
                        </div>
                      </div>
                      <Link to="/projects" className="px-3 py-1.5 bg-white border border-[#D7DDD5] text-xs font-semibold rounded-md">
                        Manage
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SUPPLIER VIEW */}
          {activeRole === 'supplier' && (
            <div className="space-y-6">
              {primaryBusiness ? (
                <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Store className="w-6 h-6 text-[#245A45] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[#245A45]">
                        {primaryBusiness.subscriptionTier} Plan (Indicative Demo)
                      </div>
                      <h2 className="font-display font-bold text-lg text-[#202B28]">{primaryBusiness.name}</h2>
                      <div className="text-xs text-[#202B28]/70">
                        {primaryBusiness.town}, {primaryBusiness.county} · Coverage: {primaryBusiness.deliveryCoverage.join(', ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/businesses/${primaryBusiness.slug}`}
                      className="px-3.5 py-2 bg-white border border-[#D7DDD5] text-xs font-semibold rounded-md"
                    >
                      View Storefront
                    </Link>
                    <button
                      type="button"
                      onClick={() => setShowAddProduct((v) => !v)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#E97936] text-white text-xs font-semibold rounded-md"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Material Listing
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-5 flex items-center justify-between gap-4">
                  <div className="text-xs text-[#202B28]/80">
                    You are previewing Supplier Mode without a linked business storefront. Sign in as Demo Supplier (Athi Timber & Hardware) to reply to RFQs and manage listings.
                  </div>
                  <button
                    type="button"
                    onClick={() => quickSignInDemo('supplier@demo.jijenge.co.ke')}
                    className="px-4 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md whitespace-nowrap"
                  >
                    Switch to Demo Supplier
                  </button>
                </div>
              )}

              {showAddProduct && (
                <form onSubmit={handleCreateProduct} className="bg-white border border-[#245A45] rounded-md p-5 space-y-4">
                  <h3 className="font-display font-bold text-base text-[#202B28]">Publish Material Listing</h3>
                  {pError && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{pError}</div>}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="np-name" className="block text-xs font-semibold mb-1">Product Name *</label>
                      <input
                        id="np-name"
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="e.g. Twisted Steel Rebar D10 (12m)"
                        className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                      />
                    </div>
                    <div>
                      <label htmlFor="np-price" className="block text-xs font-semibold mb-1">Indicative Price (KES)</label>
                      <input
                        id="np-price"
                        type="number"
                        min={1}
                        required
                        value={pPrice}
                        onChange={(e) => setPPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                      />
                    </div>
                    <div>
                      <label htmlFor="np-unit" className="block text-xs font-semibold mb-1">Unit</label>
                      <select
                        id="np-unit"
                        value={pUnit}
                        onChange={(e) => setPUnit(e.target.value as ProductListing['unit'])}
                        className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                      >
                        <option value="Bags">Bags</option>
                        <option value="Pieces">Pieces</option>
                        <option value="Metres">Metres</option>
                        <option value="Square metres">Square metres</option>
                        <option value="Tonnes">Tonnes</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="np-qty" className="block text-xs font-semibold mb-1">Available Qty</label>
                      <input
                        id="np-qty"
                        type="number"
                        min={0}
                        value={pQty}
                        onChange={(e) => setPQty(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                      />
                    </div>
                    <div>
                      <label htmlFor="np-county" className="block text-xs font-semibold mb-1">Depot County</label>
                      <select
                        id="np-county"
                        value={pCounty}
                        onChange={(e) => setPCounty(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                      >
                        {KENYAN_COUNTIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="np-desc" className="block text-xs font-semibold mb-1">Description *</label>
                      <textarea
                        id="np-desc"
                        rows={2}
                        required
                        value={pDesc}
                        onChange={(e) => setPDesc(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                      />
                    </div>
                  </div>
                  <button type="submit" className="px-4 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md">
                    Save & Publish Listing
                  </button>
                </form>
              )}

              {/* Incoming Matched RFQs (Supplier Inbox) */}
              <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#245A45]" />
                    <h2 className="font-display font-bold text-lg text-[#202B28]">
                      Incoming Quote Requests ({providerRfqs.length})
                    </h2>
                  </div>
                  <span className="text-xs text-[#202B28]/60">Matched to your categories & delivery counties</span>
                </div>

                {providerRfqs.length === 0 ? (
                  <p className="text-sm text-[#202B28]/65">No matched quote requests in your inbox yet.</p>
                ) : (
                  <div className="space-y-3">
                    {providerRfqs.map((rfq) => (
                      <div key={rfq.id} className="border border-[#E2E6E0] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-mono text-xs font-semibold text-[#245A45]">
                            {rfq.referenceCode} · {rfq.status}
                          </div>
                          <div className="font-display font-semibold text-base text-[#202B28]">
                            {rfq.itemNeeded} ({rfq.quantity} {rfq.unit})
                          </div>
                          <div className="text-xs text-[#202B28]/70">
                            Buyer: {rfq.buyerName} · Deliver to {rfq.town}, {rfq.county} by {rfq.requiredDeliveryDate}
                          </div>
                          <p className="text-xs text-[#202B28]/75">{rfq.specifications}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQuotingRfq(rfq);
                            setQError(null);
                            setQSuccess(null);
                          }}
                          className="px-4 py-2 bg-[#E97936] hover:bg-[#D46726] text-white text-xs font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
                        >
                          Submit Quotation
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Supplier Catalogue Management */}
              {supplierProducts.length > 0 && (
                <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-[#245A45]" />
                    <h2 className="font-display font-bold text-lg text-[#202B28]">
                      Your Product Listings ({supplierProducts.length})
                    </h2>
                  </div>
                  <div className="divide-y divide-[#E2E6E0]">
                    {supplierProducts.map((prod) => (
                      <div key={prod.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                        <div>
                          <div className="font-semibold text-[#202B28]">{prod.name}</div>
                          <div className="text-xs text-[#202B28]/65 font-mono tabular-nums">
                            {formatKES(prod.indicativePriceKes)} / {prod.unit} · Status: {prod.availability}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleProductPause(prod)}
                          className="px-3 py-1.5 border border-[#D7DDD5] text-xs font-semibold rounded-md hover:bg-[#F2F4F1] self-start sm:self-auto"
                        >
                          {prod.availability === 'Paused' ? 'Resume Listing' : 'Pause Listing'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PROFESSIONAL VIEW */}
          {activeRole === 'professional' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E6E0] rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <UserCheck className="w-6 h-6 text-[#245A45] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#202B28]">Professional Profile & Availability</h2>
                    <p className="text-xs text-[#202B28]/70 mt-0.5">
                      Profile completeness: <strong className="font-mono tabular-nums">85%</strong> · Browsing construction job opportunities is always free.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="pro-status-sel" className="text-xs font-semibold">Availability:</label>
                  <select
                    id="pro-status-sel"
                    value={proAvailability}
                    onChange={(e) => setProAvailability(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-[#D7DDD5] rounded-md bg-white"
                  >
                    <option value="Available Now">Available Now</option>
                    <option value="Limited Availability">Limited Availability</option>
                    <option value="Booked Until Next Month">Booked Until Next Month</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-3">
                  <h3 className="font-display font-bold text-base text-[#202B28]">
                    Service Enquiries ({enquiries.length})
                  </h3>
                  {enquiries.length === 0 ? (
                    <p className="text-xs text-[#202B28]/65">No new service enquiries yet.</p>
                  ) : (
                    enquiries.map((e) => (
                      <div key={e.id} className="p-3 bg-[#F2F4F1] rounded-md text-xs space-y-1">
                        <div className="font-semibold text-[#202B28]">{e.senderName} · {e.county}</div>
                        <p className="text-[#202B28]/75">{e.scopeDescription}</p>
                        <div className="font-mono text-[#245A45]">Target: {e.preferredDate}</div>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-3">
                  <h3 className="font-display font-bold text-base text-[#202B28]">Next Actions</h3>
                  <div className="flex flex-wrap gap-2">
                    <Link to="/jobs" className="px-3.5 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md">
                      Browse Free Jobs Board
                    </Link>
                    <Link to="/professionals" className="px-3.5 py-2 bg-[#F2F4F1] text-xs font-semibold rounded-md">
                      View Public Directory
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SERVICE PARTNER VIEW */}
          {activeRole === 'service_partner' && (
            <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-[#245A45]" />
                <h2 className="font-display font-bold text-lg text-[#202B28]">
                  Equipment & Service Partner Fleet ({equipment.length} Demo Units)
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {equipment.map((eq) => (
                  <div key={eq.id} className="border border-[#E2E6E0] rounded-md p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#245A45]">{eq.category} · {eq.county}</div>
                      <div className="font-display font-semibold text-sm text-[#202B28]">{eq.name}</div>
                      <div className="text-xs font-mono tabular-nums text-[#202B28]/75 mt-1">
                        {formatKES(eq.rateKes)} {eq.rateUnit}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#202B28]/70">{eq.availability}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ADMIN MODERATION VIEW */}
          {(activeRole === 'admin' || user.roles.includes('admin')) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#245A45]" />
                    <h2 className="font-display font-bold text-lg text-[#202B28]">
                      Admin Verification & Moderation Queue ({adminQueue.length})
                    </h2>
                  </div>
                  <Link
                    to="/jijenge/admin"
                    className="px-3.5 py-1.5 bg-[#202B28] hover:bg-[#245A45] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                  >
                    Open Full Admin Portal →
                  </Link>
                </div>
                <div className="space-y-3">
                  {adminQueue.map((item) => (
                    <div key={item.id} className="border border-[#E2E6E0] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#245A45]">
                          {item.targetType.toUpperCase()} · {item.status}
                        </div>
                        <div className="font-display font-semibold text-sm text-[#202B28]">{item.targetName}</div>
                        <div className="text-xs text-[#202B28]/70 mt-0.5">{item.reason}</div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAdminDecision(item.id, 'Approved')}
                          className="px-3 py-1.5 bg-[#245A45] text-white text-xs font-semibold rounded-md"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminDecision(item.id, 'Flagged / Paused')}
                          className="px-3 py-1.5 bg-[#F2F4F1] text-[#202B28] text-xs font-semibold rounded-md"
                        >
                          Flag / Pause
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 space-y-3">
                <h3 className="font-display font-bold text-base text-[#202B28]">Audit Log Trail</h3>
                <ul className="space-y-2 text-xs">
                  {auditLogs.map((log) => (
                    <li key={log.id} className="bg-white border border-[#E2E6E0] rounded-sm p-2.5">
                      <div className="font-mono font-semibold text-[#245A45]">{log.action}</div>
                      <div className="text-[#202B28]/80">{log.target} · by {log.actor}</div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}

      {/* Supplier Submit Quotation Modal */}
      {quotingRfq && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7DDD5] rounded-md max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs font-semibold text-[#245A45]">{quotingRfq.referenceCode}</div>
                <h2 className="font-display font-bold text-lg text-[#202B28]">
                  Submit Quotation · {quotingRfq.itemNeeded}
                </h2>
              </div>
              <button type="button" onClick={() => setQuotingRfq(null)} className="text-xs font-semibold text-[#202B28]/60">
                Close
              </button>
            </div>

            {qError && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{qError}</div>}

            <form onSubmit={handleSubmitQuotation} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sq-unit-price" className="block text-xs font-semibold mb-1">
                    Unit Price (KES / {quotingRfq.unit}) *
                  </label>
                  <input
                    id="sq-unit-price"
                    type="number"
                    min={1}
                    required
                    value={qUnitPrice}
                    onChange={(e) => setQUnitPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="sq-deliv" className="block text-xs font-semibold mb-1">
                    Delivery Cost (KES) *
                  </label>
                  <input
                    id="sq-deliv"
                    type="number"
                    min={0}
                    required
                    value={qDeliveryCost}
                    onChange={(e) => setQDeliveryCost(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="sq-date" className="block text-xs font-semibold mb-1">Est. Delivery Date</label>
                  <input
                    id="sq-date"
                    type="date"
                    required
                    value={qDeliveryDate}
                    onChange={(e) => setQDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="sq-valid" className="block text-xs font-semibold mb-1">Valid Until</label>
                  <input
                    id="sq-valid"
                    type="date"
                    required
                    value={qValidUntil}
                    onChange={(e) => setQValidUntil(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                  />
                </div>
              </div>

              <div className="bg-[#F2F4F1] p-3 rounded-md flex items-center justify-between text-xs font-semibold">
                <span>Computed Landed Total ({quotingRfq.quantity} {quotingRfq.unit} + Delivery):</span>
                <span className="font-mono text-base text-[#245A45] tabular-nums">
                  {formatKES(calculateQuotationLandedTotal(qUnitPrice, quotingRfq.quantity, qDeliveryCost))}
                </span>
              </div>

              <div>
                <label htmlFor="sq-terms" className="block text-xs font-semibold mb-1">Payment & Offloading Terms *</label>
                <input
                  id="sq-terms"
                  required
                  value={qTerms}
                  onChange={(e) => setQTerms(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>

              <div>
                <label htmlFor="sq-notes" className="block text-xs font-semibold mb-1">Notes (Optional)</label>
                <textarea
                  id="sq-notes"
                  rows={2}
                  value={qNotes}
                  onChange={(e) => setQNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>

              <button
                type="submit"
                className="w-full px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
              >
                Send Formal Quotation
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
