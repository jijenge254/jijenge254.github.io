import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Flag, Heart, MapPin, MessageSquare, Truck } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { formatKES } from '../shared/domain';
import { useAuth } from '../context/AuthContext';
import type { BusinessStorefront, ProductListing } from '../shared/types';
import { SafeImage, TrustTransparencyBadge } from '../components/common/SafeImage';
import { ProductCard } from '../components/marketplace/ProductCard';
import { QuoteRequestForm } from '../components/quotes/QuoteRequestForm';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, quickSignInDemo, savedProductIds, toggleSavedProduct } = useAuth();
  const [product, setProduct] = useState<ProductListing | null>(null);
  const [business, setBusiness] = useState<BusinessStorefront | undefined>(undefined);
  const [related, setRelated] = useState<ProductListing[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [showRfq, setShowRfq] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactNote, setContactNote] = useState('');
  const [contactChannel, setContactChannel] = useState<'Platform Inbox' | 'WhatsApp Handoff'>('Platform Inbox');
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiClient
      .getProductBySlug(slug)
      .then((res) => {
        setProduct(res.data.product);
        setBusiness(res.data.business);
        setRelated(res.data.related);
        setActiveImage(res.data.product.imageUrl);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const handleContactSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !business) return;
    if (!user) {
      await quickSignInDemo('buyer@demo.jijenge.co.ke');
    }
    const res = await apiClient.createEnquiry({
      targetType: 'business',
      targetId: business.id,
      county: product.county,
      preferredDate: '2026-12-01',
      scopeDescription: contactNote || `Enquiry regarding ${product.name}`,
      contactPreference: contactChannel,
      consentGiven: true,
    });
    setContactFeedback(
      res.data.handoff?.handoffNote ?? 'Enquiry recorded in your Platform Inbox and Messages.',
    );
    setContactNote('');
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!user) {
      await quickSignInDemo('buyer@demo.jijenge.co.ke');
    }
    await apiClient.reportListing({
      targetType: 'listing',
      targetId: product.id,
      targetName: product.name,
      reason: reportReason,
    });
    setReportFeedback('Report logged for Jijenge moderation review.');
    setReportReason('');
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-[#F2F4F1] rounded-md animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-[#202B28]">Product listing not found</h1>
        <Link to="/marketplace" className="inline-block mt-4 text-sm font-semibold text-[#245A45] hover:underline">
          Return to Materials Marketplace
        </Link>
      </div>
    );
  }

  const isSaved = savedProductIds.includes(product.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#202B28]/75 hover:text-[#245A45] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Gallery & Specs */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[4/3] bg-[#F2F4F1] border border-[#E2E6E0] rounded-md overflow-hidden">
            <SafeImage src={activeImage || product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
          </div>

          {product.galleryUrls.length > 1 && (
            <div className="flex gap-3">
              {product.galleryUrls.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`w-24 aspect-[4/3] rounded-md overflow-hidden border-2 ${
                    activeImage === url ? 'border-[#245A45]' : 'border-[#E2E6E0]'
                  }`}
                >
                  <SafeImage src={url} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="border-t border-[#E2E6E0] pt-6">
            <h2 className="font-display font-semibold text-lg text-[#202B28] mb-3">Description</h2>
            <p className="text-sm text-[#202B28]/80 leading-relaxed">{product.description}</p>
          </div>

          <div className="border-t border-[#E2E6E0] pt-6">
            <h2 className="font-display font-semibold text-lg text-[#202B28] mb-3">Technical Specifications</h2>
            <dl className="divide-y divide-[#E2E6E0] border border-[#E2E6E0] rounded-md">
              {product.specifications.map((spec) => (
                <div key={spec.label} className="grid grid-cols-2 px-4 py-3 text-sm">
                  <dt className="text-[#202B28]/65">{spec.label}</dt>
                  <dd className="font-medium text-[#202B28] tabular-nums">{spec.value}</dd>
                </div>
              ))}
              <div className="grid grid-cols-2 px-4 py-3 text-sm">
                <dt className="text-[#202B28]/65">Available Demo Quantity</dt>
                <dd className="font-mono font-medium text-[#202B28] tabular-nums">
                  {product.availableQuantity.toLocaleString()} {product.unit}
                </dd>
              </div>
              <div className="grid grid-cols-2 px-4 py-3 text-sm">
                <dt className="text-[#202B28]/65">Last Updated</dt>
                <dd className="font-mono text-[#202B28]/80 tabular-nums">{product.updatedAt.slice(0, 10)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Contiguous Purchase & RFQ Module */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-5">
            <div className="text-xs text-[#202B28]/60 flex items-center gap-2">
              <span className="font-semibold text-[#245A45]">{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{product.availability}</span>
              <span aria-hidden="true">·</span>
              <span>Demo listing</span>
            </div>

            <h1 className="font-display font-bold text-2xl text-[#202B28]">{product.name}</h1>

            <div className="pt-2 border-t border-[#F2F4F1]">
              <div className="text-xs text-[#202B28]/60 mb-1">Indicative Price</div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono font-bold text-2xl text-[#202B28] tabular-nums">
                  {formatKES(product.indicativePriceKes)}
                </span>
                {product.indicativePriceKes !== null && (
                  <span className="text-sm text-[#202B28]/65">per {product.unit}</span>
                )}
              </div>
              <p className="text-xs text-[#202B28]/65 mt-1.5">
                Final pricing depends on order volume, delivery county, and offloading access. Request a formal quotation before committing.
              </p>
            </div>

            <div className="space-y-2 text-sm text-[#202B28]/80 bg-[#F2F4F1] rounded-md p-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#245A45]" />
                <span>Depot: {product.town}, {product.county}</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#245A45]" />
                <span>
                  {product.deliveryAvailable
                    ? `Delivery available (${product.deliveryLeadDays})`
                    : 'Depot pickup only'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setShowRfq((v) => !v)}
                className="w-full px-5 py-3 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors"
              >
                {showRfq ? 'Hide Quote Request Form' : 'Request a Quote'}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowContactModal((v) => !v)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  Contact Supplier
                </button>
                <button
                  type="button"
                  onClick={() => toggleSavedProduct(product.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-[#D7DDD5] hover:bg-[#F2F4F1] text-[#202B28] text-xs font-semibold rounded-md transition-colors"
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#E97936] text-[#E97936]' : ''}`} />
                  {isSaved ? 'Saved' : 'Save Product'}
                </button>
              </div>
            </div>

            {/* Supplier Info */}
            {business && (
              <div className="pt-4 border-t border-[#E2E6E0] space-y-2">
                <div className="flex items-center justify-between">
                  <Link
                    to={`/businesses/${business.slug}`}
                    className="font-display font-semibold text-sm text-[#202B28] hover:text-[#245A45] hover:underline"
                  >
                    {business.name}
                  </Link>
                  <Link
                    to={`/businesses/${business.slug}`}
                    className="text-xs font-semibold text-[#245A45] hover:underline"
                  >
                    Visit Storefront →
                  </Link>
                </div>
                <p className="text-xs text-[#202B28]/70">{business.deliveryNotes}</p>
                <TrustTransparencyBadge
                  status={business.verificationChecks[0]?.level ?? product.verificationStatus}
                  check={business.verificationChecks[0]}
                />
              </div>
            )}

            <div className="pt-2 border-t border-[#F2F4F1] flex justify-end">
              <button
                type="button"
                onClick={() => setShowReport((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[#202B28]/55 hover:text-[#202B28]"
              >
                <Flag className="w-3.5 h-3.5" />
                Report listing
              </button>
            </div>
          </div>

          {/* Inline Contact Supplier Panel */}
          {showContactModal && (
            <form onSubmit={handleContactSupplier} className="bg-white border border-[#245A45] rounded-md p-5 space-y-3">
              <h3 className="font-display font-semibold text-base text-[#202B28]">Contact {product.businessName}</h3>
              {contactFeedback ? (
                <div className="text-xs text-[#245A45] bg-[#F2F4F1] p-3 rounded-md flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{contactFeedback}</span>
                </div>
              ) : (
                <>
                  <textarea
                    rows={3}
                    required
                    value={contactNote}
                    onChange={(e) => setContactNote(e.target.value)}
                    placeholder="Ask about batch availability, cut lengths, or offloading access..."
                    className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={contactChannel}
                      onChange={(e) => setContactChannel(e.target.value as 'Platform Inbox' | 'WhatsApp Handoff')}
                      className="px-3 py-2 text-xs border border-[#D7DDD5] rounded-md bg-white"
                    >
                      <option value="Platform Inbox">Platform Inbox</option>
                      <option value="WhatsApp Handoff">Log WhatsApp Handoff</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md"
                    >
                      Send Enquiry
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* Inline Report Panel */}
          {showReport && (
            <form onSubmit={handleReport} className="bg-white border border-[#D7DDD5] rounded-md p-5 space-y-3">
              <h3 className="font-display font-semibold text-sm text-[#202B28]">Report Inaccurate Listing</h3>
              {reportFeedback ? (
                <p className="text-xs text-[#245A45]">{reportFeedback}</p>
              ) : (
                <>
                  <textarea
                    rows={2}
                    required
                    minLength={8}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Describe outdated pricing, wrong stock status, or misleading details..."
                    className="w-full px-3 py-2 text-xs border border-[#D7DDD5] rounded-md"
                  />
                  <button type="submit" className="px-3.5 py-2 bg-[#202B28] text-white text-xs font-semibold rounded-md">
                    Submit Report
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Inline Quote Request Form Section */}
      {showRfq && (
        <section className="mt-10 bg-white border border-[#245A45] rounded-md p-6 sm:p-8">
          <h2 className="font-display font-bold text-xl text-[#202B28] mb-1">
            Request Quotation for {product.name}
          </h2>
          <p className="text-sm text-[#202B28]/70 mb-6">
            Specify exact quantity and delivery location. This request will be routed privately to relevant matched suppliers.
          </p>
          <QuoteRequestForm initialProduct={product} />
        </section>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#E2E6E0]">
          <h2 className="font-display font-bold text-xl text-[#202B28] mb-6">Related Construction Materials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
