import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Filter, X } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { filterAndSortProducts } from '../shared/domain';
import {
  KENYAN_COUNTIES,
  type Category,
  type PredictiveSearchSuggestion,
  type ProductListing,
} from '../shared/types';
import { ProductCard } from '../components/marketplace/ProductCard';
import { MarketplaceHeader } from '../components/marketplace/MarketplaceHeader';

export function MarketplacePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<ProductListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') ?? 'All');
  const [selectedCounty, setSelectedCounty] = useState(searchParams.get('county') ?? 'All Counties');
  const [deliveryOnly, setDeliveryOnly] = useState(searchParams.get('deliveryOnly') === 'true');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [verificationFilter, setVerificationFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');

  useEffect(() => {
    Promise.all([apiClient.products.list(), apiClient.products.listCategories()])
      .then(([prodRes, catRes]) => {
        setProducts(prodRes.data);
        setCategories(catRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category');
    const countyParam = searchParams.get('county');
    if (qParam !== null) setQuery(qParam);
    if (catParam !== null) setSelectedCategory(catParam);
    if (countyParam !== null) setSelectedCounty(countyParam);
  }, [searchParams]);

  const handleSelectSuggestion = (suggestion: PredictiveSearchSuggestion) => {
    if (suggestion.kind === 'product' && suggestion.productSlug) {
      navigate(`/products/${suggestion.productSlug}`);
      return;
    }
    if (suggestion.kind === 'category' && suggestion.categoryName) {
      setSelectedCategory(suggestion.categoryName);
      setQuery('');
      return;
    }
    setQuery(suggestion.queryValue);
    if (suggestion.categoryName) {
      setSelectedCategory(suggestion.categoryName);
    }
  };

  const filtered = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        category: selectedCategory,
        county: selectedCounty,
        deliveryOnly,
        inStockOnly,
        verification: verificationFilter,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sortBy,
      }),
    [products, query, selectedCategory, selectedCounty, deliveryOnly, inStockOnly, verificationFilter, maxPrice, sortBy],
  );

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('All');
    setSelectedCounty('All Counties');
    setDeliveryOnly(false);
    setInStockOnly(false);
    setMaxPrice('');
    setVerificationFilter('All');
    setSortBy('featured');
    setSearchParams({});
  };

  const FilterPanel = (
    <div className="space-y-5">
      <div>
        <label htmlFor="filter-county" className="block text-xs font-semibold text-[#202B28] mb-1.5">
          County / Location
        </label>
        <select
          id="filter-county"
          value={selectedCounty}
          onChange={(e) => setSelectedCounty(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
        >
          <option value="All Counties">All Counties</option>
          {KENYAN_COUNTIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-max-price" className="block text-xs font-semibold text-[#202B28] mb-1.5">
          Maximum Unit Price (KES)
        </label>
        <input
          id="filter-max-price"
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g. 5000"
          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
        />
      </div>

      <div>
        <label htmlFor="filter-verification" className="block text-xs font-semibold text-[#202B28] mb-1.5">
          Verification Label (Demo)
        </label>
        <select
          id="filter-verification"
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white focus:outline-none focus:border-[#245A45]"
        >
          <option value="All">All Listings</option>
          <option value="business_reviewed">Business information submitted</option>
          <option value="phone_verified">Contact information confirmed</option>
        </select>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#E2E6E0]">
        <label className="flex items-center gap-2 text-sm text-[#202B28] cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-4 h-4 accent-[#245A45]"
          />
          In stock only
        </label>
        <label className="flex items-center gap-2 text-sm text-[#202B28] cursor-pointer">
          <input
            type="checkbox"
            checked={deliveryOnly}
            onChange={(e) => setDeliveryOnly(e.target.checked)}
            className="w-4 h-4 accent-[#245A45]"
          />
          Delivery available
        </label>
      </div>

      <button
        type="button"
        onClick={clearFilters}
        className="w-full px-3 py-2 text-xs font-semibold text-[#202B28] bg-[#F2F4F1] hover:bg-[#E7EBE5] rounded-md transition-colors"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <MarketplaceHeader
        query={query}
        onQueryChange={setQuery}
        onSelectSuggestion={handleSelectSuggestion}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        sortBy={sortBy}
        onSortChange={setSortBy}
        products={products}
        categories={categories}
        onOpenMobileFilters={() => setMobileFiltersOpen(true)}
      />

      {/* Main Grid with Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#E2E6E0] rounded-md p-5 sticky top-20">
          <div className="flex items-center gap-2 font-display font-semibold text-sm text-[#202B28] pb-3 mb-4 border-b border-[#E2E6E0]">
            <Filter className="w-4 h-4 text-[#245A45]" />
            <span>Filter Materials</span>
          </div>
          {FilterPanel}
        </aside>

        <div className="lg:col-span-9">
          <div className="text-xs text-[#202B28]/65 mb-4 tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-10 text-center">
              <h2 className="font-display font-semibold text-lg text-[#202B28]">No matching materials found</h2>
              <p className="text-sm text-[#202B28]/70 mt-1 max-w-md mx-auto">
                Try broadening your county or category filters, or submit a custom quote request to reach local hardware suppliers.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 bg-white border border-[#D7DDD5] text-sm font-semibold rounded-md"
                >
                  Clear Filters
                </button>
                <Link
                  to="/request-quote"
                  className="px-4 py-2 bg-[#E97936] text-white text-sm font-semibold rounded-md"
                >
                  Request a Quote
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filtered.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end lg:hidden">
          <div className="w-full max-w-xs bg-white h-full p-5 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E2E6E0]">
              <span className="font-display font-semibold text-base text-[#202B28]">Filter Materials</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="p-1.5 text-[#202B28]/70 hover:text-[#202B28]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full mt-5 px-4 py-2.5 bg-[#245A45] text-white text-sm font-semibold rounded-md"
            >
              Show {filtered.length} Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
