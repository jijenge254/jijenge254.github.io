import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldAlert, X } from 'lucide-react';
import { apiClient, ApiClientError } from '../../lib/apiClient';
import { useAuth } from '../../context/AuthContext';
import { formatKES } from '../../shared/domain';
import { KENYAN_COUNTIES, type ProductListing, type QuoteRequest } from '../../shared/types';

interface QuickQuoteModalProps {
  product: ProductListing;
  onClose: () => void;
}

export function QuickQuoteModal({ product, onClose }: QuickQuoteModalProps) {
  const { user, quickSignInDemo, refreshNotifications } = useAuth();
  const [quantity, setQuantity] = useState(product.minOrderQuantity);
  const [county, setCounty] = useState(product.county);
  const [town, setTown] = useState(product.town);
  const [requiredDeliveryDate, setRequiredDeliveryDate] = useState('2026-12-08');
  const [deliveryRequired, setDeliveryRequired] = useState(product.deliveryAvailable);
  const [specifications, setSpecifications] = useState(
    `Quick quote request for ${product.name} (${product.minOrderQuantity}+ ${product.unit}). Please confirm stock and site delivery schedule.`,
  );
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdRfq, setCreatedRfq] = useState<QuoteRequest | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) {
      setError('Please sign in first (or click Sign In as Demo Buyer below) to submit your quick quote.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.quotes.create({
        productId: product.id,
        itemNeeded: product.name,
        categoryName: product.categoryName,
        quantity: Number(quantity),
        unit: product.unit,
        county,
        town,
        requiredDeliveryDate,
        deliveryRequired,
        specifications,
        contactPreference: 'Platform Inbox',
        consentToShareWithMatched: consent,
        selectedBusinessIds: [product.businessId],
      });
      setCreatedRfq(res.data);
      await refreshNotifications();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit quick quote. Please check all required fields.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-quote-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#D7DDD5] rounded-md max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2E6E0]">
          <div>
            <div className="text-xs font-semibold text-[#245A45]">
              Quick Quote · {product.businessName}
            </div>
            <h2 id="quick-quote-title" className="font-display font-bold text-lg text-[#202B28] mt-0.5">
              {product.name}
            </h2>
            <div className="text-xs text-[#202B28]/65 font-mono tabular-nums mt-0.5">
              Indicative: {formatKES(product.indicativePriceKes)} / {product.unit} · Min order: {product.minOrderQuantity} {product.unit}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick quote modal"
            className="p-1.5 text-[#202B28]/65 hover:text-[#202B28] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {createdRfq ? (
          <div className="space-y-4">
            <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#245A45] shrink-0 mt-0.5" />
              <div className="text-sm text-[#202B28]">
                <div className="font-display font-bold">
                  Quick Quote Sent · {createdRfq.referenceCode}
                </div>
                <p className="text-xs text-[#202B28]/80 mt-1">
                  Sent privately to <strong>{createdRfq.matchedBusinessNames.join(', ')}</strong> for{' '}
                  <strong>{createdRfq.quantity} {createdRfq.unit}</strong> delivered to{' '}
                  <strong>{createdRfq.town}, {createdRfq.county}</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-[#D7DDD5] text-xs font-semibold rounded-md hover:bg-[#F2F4F1]"
              >
                Continue Browsing
              </button>
              <Link
                to="/quotes"
                onClick={onClose}
                className="px-4 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md"
              >
                Open Quotes Workspace
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {!user && (
              <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="inline-flex items-center gap-2 text-xs text-[#202B28]/80">
                  <Lock className="w-4 h-4 text-[#245A45] shrink-0" />
                  Sign in to send & track this quote request.
                </span>
                <button
                  type="button"
                  onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
                  className="px-3 py-1.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md whitespace-nowrap"
                >
                  Sign In as Demo Buyer
                </button>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-3 text-xs flex items-start gap-2" role="alert">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="qq-qty" className="block text-xs font-semibold mb-1">
                  Quantity ({product.unit}) *
                </label>
                <input
                  id="qq-qty"
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="qq-date" className="block text-xs font-semibold mb-1">
                  Target Delivery Date *
                </label>
                <input
                  id="qq-date"
                  type="date"
                  required
                  value={requiredDeliveryDate}
                  onChange={(e) => setRequiredDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="qq-county" className="block text-xs font-semibold mb-1">
                  Delivery County *
                </label>
                <select
                  id="qq-county"
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                >
                  {KENYAN_COUNTIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="qq-town" className="block text-xs font-semibold mb-1">
                  Site Town / Area *
                </label>
                <input
                  id="qq-town"
                  required
                  value={town}
                  onChange={(e) => setTown(e.target.value)}
                  placeholder="e.g. Ruaka, Syokimau"
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
            </div>

            <div>
              <label htmlFor="qq-specs" className="block text-xs font-semibold mb-1">
                Specifications & Site Access Notes *
              </label>
              <textarea
                id="qq-specs"
                rows={2}
                required
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#202B28]">
              <input
                type="checkbox"
                checked={deliveryRequired}
                onChange={(e) => setDeliveryRequired(e.target.checked)}
                className="w-4 h-4 accent-[#245A45]"
              />
              Include supplier transport / site delivery fee in quote
            </label>

            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3">
              <label className="flex items-start gap-2 text-xs text-[#202B28]/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#245A45] shrink-0"
                />
                <span>
                  I consent to sharing this request privately with {product.businessName} only under Jijenge’s{' '}
                  <Link to="/legal#privacy" onClick={onClose} className="text-[#245A45] font-semibold hover:underline">
                    privacy policy
                  </Link>{' '}
                  (phone numbers are never broadcast to unrelated sellers).
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold border border-[#D7DDD5] rounded-md hover:bg-[#F2F4F1]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#E97936] hover:bg-[#D46726] disabled:opacity-60 text-white text-xs font-semibold rounded-md whitespace-nowrap"
              >
                {submitting ? 'Sending Quick Quote...' : 'Send Quick Quote'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
