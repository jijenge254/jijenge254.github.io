import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { filterProfessionals } from '../shared/domain';
import { KENYAN_COUNTIES, type ProfessionalProfile } from '../shared/types';
import { ProfessionalCard } from '../components/professionals/ProfessionalCard';

const TRADES = [
  'All Trades',
  'Mason',
  'Electrician',
  'Plumber',
  'Carpenter',
  'Welder',
  'Painter',
  'Architect',
  'Quantity Surveyor',
  'Civil Engineer',
  'General Contractor',
];

export function ProfessionalsPage() {
  const [pros, setPros] = useState<ProfessionalProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [trade, setTrade] = useState('All Trades');
  const [county, setCounty] = useState('All Counties');
  const [availability, setAvailability] = useState('All');
  const [minYears, setMinYears] = useState<number>(0);
  const [hasPortfolioOnly, setHasPortfolioOnly] = useState(false);

  useEffect(() => {
    apiClient
      .getProfessionals()
      .then((res) => setPros(res.data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () =>
      filterProfessionals(pros, {
        query,
        trade,
        county,
        availability,
        minYears,
        hasPortfolioOnly,
      }),
    [pros, query, trade, county, availability, minYears, hasPortfolioOnly],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E2E6E0]">
        <p className="text-xs font-semibold text-[#245A45] mb-1">
          Professionals & Fundis Directory · Illustrative Demo Profiles
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
          Find Skilled Construction Professionals
        </h1>
        <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
          Discover tradespeople, engineers, and architects by county coverage, experience, and transparent credential check status.
        </p>
      </div>

      {/* Filters */}
      <div className="py-5 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 my-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="lg:col-span-2">
          <label htmlFor="pro-search" className="block text-xs font-semibold text-[#202B28] mb-1">
            Search skill or name
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#202B28]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="pro-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. masonry, PPR, structural..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md focus:outline-none focus:border-[#245A45]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pro-trade" className="block text-xs font-semibold text-[#202B28] mb-1">
            Trade
          </label>
          <select
            id="pro-trade"
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
          >
            {TRADES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pro-county" className="block text-xs font-semibold text-[#202B28] mb-1">
            County Coverage
          </label>
          <select
            id="pro-county"
            value={county}
            onChange={(e) => setCounty(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
          >
            <option value="All Counties">All Counties</option>
            {KENYAN_COUNTIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pro-avail" className="block text-xs font-semibold text-[#202B28] mb-1">
            Availability
          </label>
          <select
            id="pro-avail"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
          >
            <option value="All">Any Availability</option>
            <option value="Available Now">Available Now</option>
            <option value="Limited Availability">Limited Availability</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="pro-exp" className="block text-xs font-semibold text-[#202B28]">
            Min. Experience: <span className="font-mono tabular-nums">{minYears} yrs</span>
          </label>
          <input
            id="pro-exp"
            type="range"
            min={0}
            max={15}
            value={minYears}
            onChange={(e) => setMinYears(Number(e.target.value))}
            className="accent-[#245A45]"
          />
          <label className="inline-flex items-center gap-1.5 text-xs text-[#202B28] cursor-pointer">
            <input
              type="checkbox"
              checked={hasPortfolioOnly}
              onChange={(e) => setHasPortfolioOnly(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#245A45]"
            />
            With portfolio samples
          </label>
        </div>
      </div>

      <div className="text-xs text-[#202B28]/65 mb-4 tabular-nums">
        Showing {filtered.length} {filtered.length === 1 ? 'profile' : 'profiles'}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 bg-[#F2F4F1] rounded-md animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-10 text-center">
          <h2 className="font-display font-semibold text-lg text-[#202B28]">No matching professionals found</h2>
          <p className="text-sm text-[#202B28]/70 mt-1">Adjust your trade, county, or experience filters to broaden results.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setTrade('All Trades');
              setCounty('All Counties');
              setAvailability('All');
              setMinYears(0);
              setHasPortfolioOnly(false);
            }}
            className="mt-4 px-4 py-2 bg-white border border-[#D7DDD5] text-sm font-semibold rounded-md"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((pro) => (
            <ProfessionalCard key={pro.id} pro={pro} />
          ))}
        </div>
      )}
    </div>
  );
}
