import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, MessageSquare, Scale } from 'lucide-react';
import { apiClient, type RfqWithQuotes } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatKES } from '../shared/domain';
import type { ProductListing } from '../shared/types';
import { QuoteRequestForm } from '../components/quotes/QuoteRequestForm';

export function RequestQuotePage() {
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId');
  const [initialProduct, setInitialProduct] = useState<ProductListing | null>(null);
  const [loading, setLoading] = useState(Boolean(productId));

  useEffect(() => {
    if (!productId) {
      setLoading(false);
      return;
    }
    apiClient
      .getProductBySlug(productId)
      .then((res) => setInitialProduct(res.data.product))
      .catch(() => setInitialProduct(null))
      .finally(() => setLoading(false));
  }, [productId]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E2E6E0] mb-8">
        <p className="text-xs font-semibold text-[#245A45] mb-1">
          Structured Request for Quotation (RFQ)
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
          Request Quotations from Matched Suppliers
        </h1>
        <p className="text-sm text-[#202B28]/70 mt-1">
          Specify your exact materials, quantities, and site location once. Jijenge routes your request only to relevant suppliers in your area.
        </p>
      </div>

      {loading ? (
        <div className="h-80 bg-[#F2F4F1] rounded-md animate-pulse" />
      ) : (
        <div className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8">
          <QuoteRequestForm initialProduct={initialProduct} />
        </div>
      )}
    </div>
  );
}

export function QuotesPage() {
  const { user, quickSignInDemo } = useAuth();
  const [rfqs, setRfqs] = useState<RfqWithQuotes[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [questionModalQuote, setQuestionModalQuote] = useState<{ businessName: string; rfqRef: string } | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [questionSent, setQuestionSent] = useState(false);

  const loadQuotes = () => {
    if (!user) return;
    setLoading(true);
    apiClient
      .getQuoteRequests()
      .then((res) => {
        setRfqs(res.data);
        if (res.data.length > 0 && !selectedRfqId) {
          setSelectedRfqId(res.data[0].id);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQuotes();
  }, [user]);

  const activeRfq = rfqs.find((r) => r.id === selectedRfqId) ?? rfqs[0] ?? null;

  const handleDecision = async (quotationId: string, status: 'Accepted (Simulated)' | 'Declined') => {
    await apiClient.updateQuotationStatus(quotationId, status);
    setStatusFeedback(
      status === 'Accepted (Simulated)'
        ? 'Quotation marked as Accepted (Simulated). You can review payment simulation next.'
        : 'Quotation marked as Declined.',
    );
    loadQuotes();
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionModalQuote) return;
    const convs = await apiClient.getConversations();
    const targetConv = convs.data[0];
    if (targetConv) {
      await apiClient.sendMessage(targetConv.id, {
        body: questionText,
        relatedRefLabel: `${questionModalQuote.rfqRef} · ${questionModalQuote.businessName}`,
      });
    }
    setQuestionSent(true);
    setQuestionText('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6E0]">
        <div>
          <p className="text-xs font-semibold text-[#245A45] mb-1">
            Quotation Comparison · Transparent Landed Cost
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
            Your Quote Requests & Supplier Offers
          </h1>
          <p className="text-sm text-[#202B28]/70 mt-1">
            Compare unit price, site delivery fees, total landed KES cost, delivery dates, and payment terms side-by-side.
          </p>
        </div>

        <Link
          to="/request-quote"
          className="px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          New Quote Request
        </Link>
      </div>

      {!user ? (
        <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-8 text-center max-w-2xl mx-auto space-y-4">
          <Lock className="w-8 h-8 text-[#245A45] mx-auto" />
          <h2 className="font-display font-bold text-xl text-[#202B28]">Sign in to compare quotations</h2>
          <p className="text-sm text-[#202B28]/75">
            Quote requests and supplier offers are protected per account. Use the Demo Buyer account to inspect RFQ-2026-104 and live quotations immediately.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
              className="px-5 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
            >
              Sign In as Demo Buyer
            </button>
            <Link
              to="/auth/sign-in"
              className="px-5 py-2.5 bg-white border border-[#D7DDD5] text-sm font-semibold rounded-md"
            >
              Other Demo Accounts
            </Link>
          </div>
        </div>
      ) : loading ? (
        <div className="h-72 bg-[#F2F4F1] rounded-md animate-pulse" />
      ) : rfqs.length === 0 ? (
        <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-10 text-center">
          <h2 className="font-display font-semibold text-lg text-[#202B28]">No quote requests yet</h2>
          <p className="text-sm text-[#202B28]/70 mt-1">Create your first structured RFQ to receive supplier quotations.</p>
          <Link to="/request-quote" className="inline-block mt-4 px-5 py-2.5 bg-[#E97936] text-white text-sm font-semibold rounded-md">
            Submit Request
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* RFQ Selector List */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-xs font-semibold text-[#202B28]/65">
              Active Requests ({rfqs.length})
            </h2>
            {rfqs.map((rfq) => (
              <button
                key={rfq.id}
                type="button"
                onClick={() => {
                  setSelectedRfqId(rfq.id);
                  setStatusFeedback(null);
                }}
                className={`w-full text-left p-4 rounded-md border transition-colors ${
                  activeRfq?.id === rfq.id
                    ? 'bg-[#F2F4F1] border-[#245A45]'
                    : 'bg-white border-[#E2E6E0] hover:border-[#245A45]/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono font-semibold text-[#245A45]">{rfq.referenceCode}</span>
                  <span className="text-[#202B28]/65">{rfq.status}</span>
                </div>
                <div className="font-display font-semibold text-sm text-[#202B28]">{rfq.itemNeeded}</div>
                <div className="text-xs text-[#202B28]/70 mt-1 tabular-nums">
                  {rfq.quantity} {rfq.unit} · {rfq.town}, {rfq.county}
                </div>
                <div className="text-xs text-[#202B28]/60 mt-2">
                  {rfq.quotations.length} {rfq.quotations.length === 1 ? 'quotation' : 'quotations'} received
                </div>
              </button>
            ))}
          </div>

          {/* Side-by-Side Comparison Workspace */}
          {activeRfq && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-[#E2E6E0] rounded-md p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2F4F1]">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#245A45]">{activeRfq.referenceCode}</span>
                    <h2 className="font-display font-bold text-xl text-[#202B28]">{activeRfq.itemNeeded}</h2>
                  </div>
                  <span className="text-xs font-semibold text-[#202B28]/70 tabular-nums">
                    Target Delivery: {activeRfq.requiredDeliveryDate}
                  </span>
                </div>
                <p className="text-sm text-[#202B28]/75 mt-3">{activeRfq.specifications}</p>
                <div className="text-xs text-[#202B28]/60 mt-2">
                  Sent privately to: <strong>{activeRfq.matchedBusinessNames.join(', ')}</strong>
                </div>
              </div>

              {statusFeedback && (
                <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#245A45]">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {statusFeedback}
                  </span>
                  <Link to="/payments" className="text-xs font-semibold underline inline-flex items-center gap-1">
                    Open Payment Simulation <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {activeRfq.quotations.length === 0 ? (
                <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-8 text-center space-y-2">
                  <Scale className="w-7 h-7 text-[#245A45]/70 mx-auto" />
                  <h3 className="font-display font-semibold text-base text-[#202B28]">Awaiting supplier quotations</h3>
                  <p className="text-xs text-[#202B28]/70 max-w-md mx-auto">
                    You can switch to the Demo Supplier account in Sign In / Dashboard to reply to this RFQ and watch it appear here live.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {activeRfq.quotations.map((q) => (
                    <article
                      key={q.id}
                      className={`bg-white border rounded-md p-5 flex flex-col justify-between space-y-4 ${
                        q.isLowestLandedPrice ? 'border-[#245A45]' : 'border-[#E2E6E0]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs text-[#245A45] font-semibold">
                              {q.isLowestLandedPrice ? 'Lowest Total Landed Quote (Demo)' : q.businessCounty}
                              {q.isFastestDelivery ? ' · Earliest Delivery' : ''}
                            </div>
                            <h3 className="font-display font-bold text-base text-[#202B28] mt-0.5">
                              {q.businessName}
                            </h3>
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#202B28]/70">{q.status}</span>
                        </div>

                        <dl className="divide-y divide-[#F2F4F1] text-sm border-y border-[#F2F4F1]">
                          <div className="py-2 flex justify-between">
                            <dt className="text-[#202B28]/65">Quoted Unit Price</dt>
                            <dd className="font-mono font-medium tabular-nums">{formatKES(q.unitPriceKes)}</dd>
                          </div>
                          <div className="py-2 flex justify-between">
                            <dt className="text-[#202B28]/65">Quantity</dt>
                            <dd className="font-mono tabular-nums">{q.quantity} {activeRfq.unit}</dd>
                          </div>
                          <div className="py-2 flex justify-between">
                            <dt className="text-[#202B28]/65">Delivery Cost</dt>
                            <dd className="font-mono tabular-nums">{formatKES(q.deliveryCostKes)}</dd>
                          </div>
                          <div className="py-2.5 flex justify-between font-semibold text-[#202B28]">
                            <dt>Total Landed Cost</dt>
                            <dd className="font-mono text-base text-[#245A45] tabular-nums">
                              {formatKES(q.totalLandedKes)}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between text-xs">
                            <dt className="text-[#202B28]/65">Estimated Delivery</dt>
                            <dd className="font-mono tabular-nums">{q.estimatedDeliveryDate}</dd>
                          </div>
                          <div className="py-2 flex justify-between text-xs">
                            <dt className="text-[#202B28]/65">Quote Valid Until</dt>
                            <dd className="font-mono tabular-nums">{q.validUntil}</dd>
                          </div>
                        </dl>

                        <div className="text-xs text-[#202B28]/75 space-y-1">
                          <p><strong>Terms:</strong> {q.termsAndConditions}</p>
                          {q.notes && <p><strong>Notes:</strong> {q.notes}</p>}
                          <p className="text-[#245A45]">{q.verificationSummary}</p>
                        </div>
                      </div>

                      <div className="pt-2 space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={q.status === 'Accepted (Simulated)'}
                            onClick={() => handleDecision(q.id, 'Accepted (Simulated)')}
                            className="px-3 py-2 bg-[#245A45] hover:bg-[#1C4736] disabled:opacity-50 text-white text-xs font-semibold rounded-md transition-colors"
                          >
                            {q.status === 'Accepted (Simulated)' ? 'Accepted (Simulated)' : 'Accept Quote (Sim)'}
                          </button>
                          <button
                            type="button"
                            disabled={q.status === 'Declined'}
                            onClick={() => handleDecision(q.id, 'Declined')}
                            className="px-3 py-2 bg-[#F2F4F1] hover:bg-[#E7EBE5] disabled:opacity-50 text-[#202B28] text-xs font-semibold rounded-md transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQuestionModalQuote({ businessName: q.businessName, rfqRef: activeRfq.referenceCode });
                            setQuestionSent(false);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#D7DDD5] text-xs font-medium text-[#202B28] hover:bg-[#F2F4F1] rounded-md"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Ask Supplier a Question
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Ask a Question Modal */}
      {questionModalQuote && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7DDD5] rounded-md max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-display font-bold text-base text-[#202B28]">
                Ask {questionModalQuote.businessName}
              </h3>
              <button type="button" onClick={() => setQuestionModalQuote(null)} className="text-xs text-[#202B28]/60">
                Close
              </button>
            </div>
            {questionSent ? (
              <div className="text-sm text-[#245A45] bg-[#F2F4F1] p-4 rounded-md">
                Question sent to supplier conversation thread. View replies in your Dashboard Messages tab.
              </div>
            ) : (
              <form onSubmit={handleAskQuestion} className="space-y-3">
                <textarea
                  rows={3}
                  required
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Ask about offloading, batch certificates, or split deliveries..."
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
                <button type="submit" className="w-full px-4 py-2.5 bg-[#245A45] text-white text-sm font-semibold rounded-md">
                  Send Question
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
