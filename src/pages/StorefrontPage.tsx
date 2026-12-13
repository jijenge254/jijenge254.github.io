import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, MapPin, Truck } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import type { BusinessStorefront, EquipmentListing, ProductListing } from '../shared/types';
import { SafeImage, TrustTransparencyBadge } from '../components/common/SafeImage';
import { ProductCard } from '../components/marketplace/ProductCard';

export function StorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, quickSignInDemo } = useAuth();
  const [business, setBusiness] = useState<BusinessStorefront | null>(null);
  const [products, setProducts] = useState<ProductListing[]>([]);
  const [equipment, setEquipment] = useState<EquipmentListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!slug) return;
    apiClient
      .getBusinessBySlug(slug)
      .then((res) => {
        setBusiness(res.data.business);
        setProducts(res.data.products);
        setEquipment(res.data.equipment);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const handleEnquire = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    if (!user) await quickSignInDemo('buyer@demo.jijenge.co.ke');
    await apiClient.createEnquiry({
      targetType: 'business',
      targetId: business.id,
      county: business.county,
      preferredDate: '2026-12-03',
      scopeDescription: message,
      contactPreference: 'Platform Inbox',
      consentGiven: true,
    });
    setSent(true);
    setMessage('');
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 bg-[#F2F4F1] rounded-md animate-pulse" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-[#202B28]">Storefront not found</h1>
        <Link to="/marketplace" className="text-sm font-semibold text-[#245A45] hover:underline mt-3 inline-block">
          Return to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Storefront Header */}
      <div className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 aspect-[4/3] lg:aspect-auto bg-[#F2F4F1]">
            <SafeImage src={business.imageUrl} alt={business.name} className="w-full h-full object-cover" />
          </div>
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div>
              <div className="text-xs text-[#202B28]/60 mb-1.5">
                <span className="font-semibold text-[#245A45]">{business.category}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{business.subscriptionTier} Storefront (Demo)</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{business.responseTimeLabel}</span>
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">{business.name}</h1>
              <p className="text-sm text-[#202B28]/75 mt-2 leading-relaxed max-w-2xl">{business.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#F2F4F1] text-xs text-[#202B28]/80">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#245A45] shrink-0" />
                <span>{business.town}, {business.county}</span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#245A45] shrink-0" />
                <span>{business.workingHours}</span>
              </div>
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#245A45] shrink-0" />
                <span>Delivers to: {business.deliveryCoverage.join(', ')}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2">
              {business.verificationChecks.map((check) => (
                <TrustTransparencyBadge key={check.id} status={check.level} check={check} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Products + Enquiry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div>
            <h2 className="font-display font-bold text-xl text-[#202B28] mb-4">
              Catalogue ({products.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>

          {equipment.length > 0 && (
            <div>
              <h2 className="font-display font-bold text-xl text-[#202B28] mb-4">
                Equipment Available for Hire ({equipment.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {equipment.map((eq) => (
                  <div key={eq.id} className="border border-[#E2E6E0] rounded-md p-4 bg-white">
                    <div className="text-xs font-medium text-[#245A45]">{eq.category}</div>
                    <div className="font-display font-semibold text-base text-[#202B28] mt-1">{eq.name}</div>
                    <div className="font-mono text-sm font-semibold text-[#202B28] mt-2 tabular-nums">
                      KES {eq.rateKes.toLocaleString('en-KE')} {eq.rateUnit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#202B28]">Send Storefront Enquiry</h2>
          <p className="text-xs text-[#202B28]/75">{business.deliveryNotes}</p>
          {sent ? (
            <div className="bg-white border border-[#245A45]/30 rounded-md p-4 text-xs text-[#245A45]">
              Enquiry sent to {business.name}. Check your Dashboard Messages to follow replies.
            </div>
          ) : (
            <form onSubmit={handleEnquire} className="space-y-3">
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="List materials or questions for this supplier..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
              />
              <button
                type="submit"
                className="w-full px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md"
              >
                Send Business Enquiry
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
