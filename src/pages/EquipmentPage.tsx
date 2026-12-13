import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, MapPin } from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatKES } from '../shared/domain';
import { KENYAN_COUNTIES, type EquipmentListing } from '../shared/types';
import { SafeImage } from '../components/common/SafeImage';

const EQUIP_CATEGORIES = [
  'All',
  'Excavators',
  'Concrete Mixers',
  'Scaffolding',
  'Generators',
  'Trucks',
  'Loaders',
  'Compactors',
  'Construction Tools',
];

export function EquipmentPage() {
  const { user, quickSignInDemo } = useAuth();
  const [items, setItems] = useState<EquipmentListing[]>([]);
  const [category, setCategory] = useState('All');
  const [county, setCounty] = useState('All Counties');
  const [selected, setSelected] = useState<EquipmentListing | null>(null);
  const [hireCounty, setHireCounty] = useState<string>('Nairobi');
  const [hireDate, setHireDate] = useState('2026-12-06');
  const [hireNotes, setHireNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (county !== 'All Counties') params.set('county', county);
    apiClient.getEquipment(params).then((res) => setItems(res.data));
  }, [category, county]);

  const submitAvailabilityEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    if (!user) await quickSignInDemo('buyer@demo.jijenge.co.ke');
    try {
      await apiClient.createEnquiry({
        targetType: 'equipment',
        targetId: selected.id,
        county: hireCounty,
        preferredDate: hireDate,
        scopeDescription: hireNotes,
        contactPreference: 'Platform Inbox',
        consentGiven: consent,
      });
      setSuccessMsg(
        `Availability enquiry sent to ${selected.providerName}. Note: Submitting an enquiry does not automatically confirm a reservation.`,
      );
      setHireNotes('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Please complete all fields and consent.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E2E6E0]">
        <p className="text-xs font-semibold text-[#245A45] mb-1">
          Equipment & Machinery Rental · Demonstration Catalogue
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
          Plant, Machinery & Site Tools Hire
        </h1>
        <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
          Check indicative daily hire rates and request availability from equipment yards. Enquiries do not automatically lock a booking until the provider confirms schedule & transport.
        </p>
      </div>

      <div className="py-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {EQUIP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                category === cat ? 'bg-[#245A45] text-white' : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          value={county}
          onChange={(e) => setCounty(e.target.value)}
          aria-label="Filter equipment by county"
          className="px-3 py-2 text-xs font-medium border border-[#D7DDD5] rounded-md bg-white shrink-0"
        >
          <option value="All Counties">All Counties</option>
          {KENYAN_COUNTIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {items.length === 0 ? (
        <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-10 text-center">
          <h2 className="font-display font-semibold text-lg text-[#202B28]">No equipment in this filter yet</h2>
          <p className="text-sm text-[#202B28]/70 mt-1">Try selecting All Categories or All Counties to view available demo machinery.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article key={item.id} className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F2F4F1]">
                <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="text-xs text-[#202B28]/60 mb-1">
                  <span className="font-semibold text-[#245A45]">{item.category}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{item.availability}</span>
                </div>
                <h2 className="font-display font-semibold text-base text-[#202B28]">{item.name}</h2>
                <p className="text-sm text-[#202B28]/75 mt-1.5 line-clamp-2">{item.description}</p>

                <dl className="mt-3 pt-3 border-t border-[#F2F4F1] space-y-1 text-xs text-[#202B28]/75">
                  {item.specifications.map((s) => (
                    <div key={s.label} className="flex justify-between">
                      <dt>{s.label}</dt>
                      <dd className="font-medium text-[#202B28]">{s.value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-auto pt-4 space-y-3">
                  <div className="flex items-baseline justify-between pt-3 border-t border-[#F2F4F1]">
                    <div>
                      <span className="font-mono font-bold text-base text-[#202B28] tabular-nums">
                        {formatKES(item.rateKes)}
                      </span>
                      <span className="text-xs text-[#202B28]/60 ml-1">{item.rateUnit}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-[#202B28]/65">
                      <MapPin className="w-3.5 h-3.5 text-[#245A45]" />
                      {item.county}
                    </span>
                  </div>

                  <div className="text-xs text-[#202B28]/70">{item.providerName}</div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setSuccessMsg(null);
                      setError(null);
                    }}
                    className="w-full px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-xs font-semibold rounded-md transition-colors"
                  >
                    Request Availability
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Availability Enquiry Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7DDD5] rounded-md max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-[#202B28]">
                  Request Availability · {selected.name}
                </h2>
                <p className="text-xs text-[#202B28]/70 mt-0.5">
                  Provider: {selected.providerName} ({selected.deliveryOptions})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-xs font-semibold text-[#202B28]/65 hover:text-[#202B28]"
              >
                Close
              </button>
            </div>

            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3 flex items-start gap-2 text-xs text-[#202B28]/80">
              <Info className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
              <span>An availability enquiry does not automatically confirm a reservation or collect payment.</span>
            </div>

            {successMsg ? (
              <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-4 text-sm text-[#245A45] flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            ) : (
              <form onSubmit={submitAvailabilityEnquiry} className="space-y-3" noValidate>
                {error && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{error}</div>}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="eq-county" className="block text-xs font-semibold mb-1">Site County</label>
                    <select
                      id="eq-county"
                      value={hireCounty}
                      onChange={(e) => setHireCounty(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                    >
                      {KENYAN_COUNTIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="eq-date" className="block text-xs font-semibold mb-1">Hire Start Date</label>
                    <input
                      id="eq-date"
                      type="date"
                      value={hireDate}
                      onChange={(e) => setHireDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="eq-notes" className="block text-xs font-semibold mb-1">
                    Duration & Site Requirements *
                  </label>
                  <textarea
                    id="eq-notes"
                    rows={3}
                    required
                    value={hireNotes}
                    onChange={(e) => setHireNotes(e.target.value)}
                    placeholder="e.g. Need 4 days hire in Ruaka with operator and low-loader drop-off..."
                    className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs text-[#202B28]/80">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#245A45]"
                  />
                  <span>I consent to sharing this equipment availability request with {selected.providerName}.</span>
                </label>
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md"
                >
                  Send Availability Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
