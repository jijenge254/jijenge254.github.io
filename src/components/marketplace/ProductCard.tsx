import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Truck } from 'lucide-react';
import { formatKES } from '../../shared/domain';
import type { ProductListing } from '../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { SafeImage, TrustTransparencyBadge } from '../common/SafeImage';
import { QuickQuoteModal } from '../quotes/QuickQuoteModal';

export function ProductCard({ product }: { product: ProductListing }) {
  const { savedProductIds, toggleSavedProduct } = useAuth();
  const [quickQuoteOpen, setQuickQuoteOpen] = useState(false);
  const isSaved = savedProductIds.includes(product.id);

  return (
    <>
      <article className="group bg-white border border-[#E2E6E0] rounded-md overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
        <div className="relative aspect-[4/3] bg-[#F2F4F1] overflow-hidden">
          <Link to={`/products/${product.slug}`} className="block w-full h-full">
            <SafeImage
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </Link>
          <button
            type="button"
            onClick={() => toggleSavedProduct(product.id)}
            className="absolute top-3 right-3 w-9 h-9 bg-white/95 border border-[#E2E6E0] rounded-md flex items-center justify-center text-[#202B28] hover:text-[#E97936] transition-colors"
            aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#E97936] text-[#E97936]' : ''}`} />
          </button>
        </div>

        <div className="p-4 flex-1 flex flex-col">
          {/* Unboxed clean metadata (Zero-Pill discipline) */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#202B28]/65 mb-1.5">
            <span className="font-medium text-[#245A45] truncate">{product.categoryName}</span>
            <span className="shrink-0">{product.availability} · Demo</span>
          </div>

          <Link
            to={`/products/${product.slug}`}
            className="font-display font-semibold text-base text-[#202B28] hover:text-[#245A45] transition-colors line-clamp-2 mb-2"
          >
            {product.name}
          </Link>

          <div className="mt-auto pt-3 border-t border-[#F2F4F1] space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="font-mono font-semibold text-base text-[#202B28] tabular-nums">
                  {formatKES(product.indicativePriceKes)}
                </span>
                {product.indicativePriceKes !== null && (
                  <span className="text-xs text-[#202B28]/60 ml-1">/ {product.unit}</span>
                )}
              </div>
              {product.deliveryAvailable && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#202B28]/65">
                  <Truck className="w-3.5 h-3.5 text-[#245A45]" />
                  Delivery
                </span>
              )}
            </div>

            <div className="text-xs text-[#202B28]/70 flex items-center justify-between gap-2">
              <Link
                to={`/businesses/${product.businessSlug}`}
                className="truncate hover:text-[#245A45] hover:underline font-medium"
              >
                {product.businessName}
              </Link>
              <span className="inline-flex items-center gap-1 shrink-0 text-[#202B28]/60">
                <MapPin className="w-3 h-3" />
                {product.county}
              </span>
            </div>

            <div className="pt-1">
              <TrustTransparencyBadge status={product.verificationStatus} compact />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Link
                to={`/products/${product.slug}`}
                className="px-3 py-2 text-xs font-semibold text-center text-[#202B28] bg-[#F2F4F1] hover:bg-[#E7EBE5] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Details
              </Link>
              <button
                type="button"
                onClick={() => setQuickQuoteOpen(true)}
                className="flex-1 px-3 py-2 text-xs font-semibold text-center text-white bg-[#245A45] hover:bg-[#1C4736] rounded-md transition-colors whitespace-nowrap"
              >
                Request Quick Quote
              </button>
            </div>
          </div>
        </div>
      </article>

      {quickQuoteOpen && (
        <QuickQuoteModal product={product} onClose={() => setQuickQuoteOpen(false)} />
      )}
    </>
  );
}
