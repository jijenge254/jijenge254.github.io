import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import { apiClient, ApiClientError } from '../../lib/apiClient';
import { useAuth } from '../../context/AuthContext';
import { KENYAN_COUNTIES, type ProductListing, type QuoteRequest } from '../../shared/types';

interface QuoteRequestFormProps {
  initialProduct?: ProductListing | null;
  onSubmitted?: (rfq: QuoteRequest) => void;
}

const UNITS = ['Bags', 'Tonnes', 'Pieces', 'Metres', 'Square metres', 'Litres', 'Rolls'] as const;
const CATEGORIES = [
  'Cement & Structural',
  'Roofing & Doors',
  'Plumbing & Water Tanks',
  'Tiles & Electrical',
];

export function QuoteRequestForm({ initialProduct, onSubmitted }: QuoteRequestFormProps) {
  const { user, quickSignInDemo, refreshNotifications } = useAuth();
  const navigate = useNavigate();

  const [itemNeeded, setItemNeeded] = useState(initialProduct?.name ?? '');
  const [categoryName, setCategoryName] = useState(initialProduct?.categoryName ?? 'Cement & Structural');
  const [quantity, setQuantity] = useState(initialProduct?.minOrderQuantity ?? 50);
  const [unit, setUnit] = useState<string>(initialProduct?.unit ?? 'Bags');
  const [county, setCounty] = useState<string>(initialProduct?.county ?? 'Nairobi');
  const [town, setTown] = useState(initialProduct?.town ?? '');
  const [requiredDeliveryDate, setRequiredDeliveryDate] = useState('2026-12-05');
  const [deliveryRequired, setDeliveryRequired] = useState(true);
  const [specifications, setSpecifications] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [contactPreference, setContactPreference] = useState<QuoteRequest['contactPreference']>('Platform Inbox');
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdRfq, setCreatedRfq] = useState<QuoteRequest | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('Please sign in first (or use the one-click Demo Buyer sign-in below) to send a quote request.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.createQuoteRequest({
        productId: initialProduct?.id,
        itemNeeded,
        categoryName,
        quantity: Number(quantity),
        unit,
        county,
        town,
        requiredDeliveryDate,
        deliveryRequired,
        specifications,
        attachmentName: attachmentName || undefined,
        contactPreference,
        consentToShareWithMatched: consent,
        selectedBusinessIds: initialProduct ? [initialProduct.businessId] : undefined,
      });
      setCreatedRfq(res.data);
      await refreshNotifications();
      onSubmitted?.(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to submit quote request. Please check your entries.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (createdRfq) {
    return (
      <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#245A45] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display font-bold text-lg text-[#202B28]">
              Request Submitted · {createdRfq.referenceCode}
            </h3>
            <p className="text-sm text-[#202B28]/80 mt-1">
              Your structured request for <strong>{createdRfq.quantity} {createdRfq.unit}</strong> of{' '}
              <strong>{createdRfq.itemNeeded}</strong> was sent privately only to{' '}
              <strong>{createdRfq.matchedBusinessNames.join(' & ')}</strong>.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E6E0] rounded-md p-4 text-xs text-[#202B28]/75 space-y-1">
          <p className="font-semibold text-[#202B28]">Privacy & No-Spam Protection Applied</p>
          <p>
            Your phone number is never broadcast to unrelated sellers. Matched suppliers can reply with formal KES quotes in your Quotes comparison workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/quotes')}
            className="px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md transition-colors"
          >
            View & Compare Quotations
          </button>
          <button
            type="button"
            onClick={() => setCreatedRfq(null)}
            className="px-4 py-2.5 bg-white border border-[#D7DDD5] text-[#202B28] text-sm font-medium rounded-md hover:bg-[#F2F4F1]"
          >
            Send Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {!user && (
        <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#202B28]/80">
            <Lock className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
            <span>
              Sign in as a Buyer to track replies and compare quotations securely.
            </span>
          </div>
          <button
            type="button"
            onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
            className="px-3.5 py-2 bg-[#245A45] hover:bg-[#1C4736] text-white text-xs font-semibold rounded-md whitespace-nowrap shrink-0"
          >
            Sign In as Demo Buyer
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-3.5 text-sm flex items-start gap-2" role="alert">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="rfq-item" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            What product or service is needed? *
          </label>
          <input
            id="rfq-item"
            type="text"
            required
            value={itemNeeded}
            onChange={(e) => setItemNeeded(e.target.value)}
            placeholder="e.g. OPC Portland Cement 42.5N or D12 Rebar"
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
          />
        </div>

        <div>
          <label htmlFor="rfq-category" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Category *
          </label>
          <select
            id="rfq-category"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="rfq-qty" className="block text-xs font-semibold text-[#202B28] mb-1.5">
              Quantity *
            </label>
            <input
              id="rfq-qty"
              type="number"
              min={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
            />
          </div>
          <div>
            <label htmlFor="rfq-unit" className="block text-xs font-semibold text-[#202B28] mb-1.5">
              Unit *
            </label>
            <select
              id="rfq-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="rfq-county" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Delivery County *
          </label>
          <select
            id="rfq-county"
            value={county}
            onChange={(e) => setCounty(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
          >
            {KENYAN_COUNTIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rfq-town" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Town / Site Area *
          </label>
          <input
            id="rfq-town"
            type="text"
            required
            value={town}
            onChange={(e) => setTown(e.target.value)}
            placeholder="e.g. Ruaka, Karen, Syokimau"
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
          />
        </div>

        <div>
          <label htmlFor="rfq-date" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Required Delivery Date *
          </label>
          <input
            id="rfq-date"
            type="date"
            required
            value={requiredDeliveryDate}
            onChange={(e) => setRequiredDeliveryDate(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
          />
        </div>

        <div>
          <label htmlFor="rfq-contact" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Preferred Contact Method
          </label>
          <select
            id="rfq-contact"
            value={contactPreference}
            onChange={(e) => setContactPreference(e.target.value as QuoteRequest['contactPreference'])}
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
          >
            <option value="Platform Inbox">Platform Inbox (Recommended)</option>
            <option value="Phone Call">Phone Call</option>
            <option value="WhatsApp Handoff">WhatsApp Handoff (Optional)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="rfq-specs" className="block text-xs font-semibold text-[#202B28] mb-1.5">
            Specifications & Delivery Notes *
          </label>
          <textarea
            id="rfq-specs"
            rows={3}
            required
            value={specifications}
            onChange={(e) => setSpecifications(e.target.value)}
            placeholder="Specify grade, dimensions, offloading needs, or site road access details..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
          />
        </div>

        <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[#202B28]">
            <input
              type="checkbox"
              checked={deliveryRequired}
              onChange={(e) => setDeliveryRequired(e.target.checked)}
              className="w-4 h-4 accent-[#245A45]"
            />
            Include site transport & delivery in quotation
          </label>

          <label className="text-xs text-[#202B28]/70 inline-flex items-center gap-2 cursor-pointer">
            <span>Attach BOQ / Spec filename (optional demo):</span>
            <input
              type="file"
              onChange={(e) => setAttachmentName(e.target.files?.[0]?.name ?? '')}
              className="text-xs max-w-[190px]"
            />
          </label>
        </div>
      </div>

      <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4">
        <label className="flex items-start gap-2.5 text-xs text-[#202B28]/85 cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-[#245A45] shrink-0"
          />
          <span>
            I consent to sharing this quote brief only with matched Jijenge suppliers in my selected county and category. Jijenge does not blast phone numbers to unrelated businesses.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto px-6 py-3 bg-[#E97936] hover:bg-[#D46726] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors"
      >
        {submitting ? 'Submitting Request...' : 'Submit Request'}
      </button>
    </form>
  );
}
