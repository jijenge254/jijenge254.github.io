import React from 'react';
import { Link } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import type { Category, PredictiveSearchSuggestion, ProductListing } from '../../shared/types';
import { PredictiveSearchInput } from './PredictiveSearchInput';

interface MarketplaceHeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSelectSuggestion: (suggestion: PredictiveSearchSuggestion) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  sortBy: 'featured' | 'price_asc' | 'price_desc' | 'newest';
  onSortChange: (sortBy: 'featured' | 'price_asc' | 'price_desc' | 'newest') => void;
  products: ProductListing[];
  categories: Category[];
  onOpenMobileFilters: () => void;
}

export function MarketplaceHeader({
  query,
  onQueryChange,
  onSelectSuggestion,
  selectedCategory,
  onSelectCategory,
  sortBy,
  onSortChange,
  products,
  categories,
  onOpenMobileFilters,
}: MarketplaceHeaderProps) {
  return (
    <>
      {/* Header Title & Primary Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6E0]">
        <div>
          <p className="text-xs font-semibold text-[#245A45] mb-1">
            Materials Marketplace · Demonstration Data
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
            Construction Materials & Hardware
          </h1>
          <p className="text-sm text-[#202B28]/70 mt-1">
            Indicative KES prices from regional suppliers. Request a tailored quotation for bulk quantities or site delivery.
          </p>
        </div>

        <Link
          to="/request-quote"
          className="px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap self-start md:self-auto"
        >
          Request Custom Quote
        </Link>
      </div>

      {/* Category Tabs + Real-Time Predictive Search + Sort Controls */}
      <div className="py-5 space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              selectedCategory === 'All'
                ? 'bg-[#245A45] text-white'
                : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                selectedCategory === cat.name
                  ? 'bg-[#245A45] text-white'
                  : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <PredictiveSearchInput
            value={query}
            onChange={onQueryChange}
            onSelectSuggestion={onSelectSuggestion}
            products={products}
            categories={categories}
            inputId="marketplace-predictive-search"
            className="flex-1 max-w-md"
            enableRemoteSuggestions
          />

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileFilters}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D7DDD5] rounded-md text-[#202B28]"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </button>

            <label htmlFor="sort-select" className="text-xs text-[#202B28]/65 whitespace-nowrap">
              Sort by:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as typeof sortBy)}
              className="px-3 py-2 text-xs font-medium border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Recently Updated</option>
            </select>
          </div>
        </div>
      </div>
    </>
  );
}
