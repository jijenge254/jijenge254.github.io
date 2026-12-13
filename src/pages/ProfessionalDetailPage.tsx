import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { KENYAN_COUNTIES, type ProfessionalProfile } from '../shared/types';
import { SafeImage } from '../components/common/SafeImage';

export function ProfessionalDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, quickSignInDemo } = useAuth();
  const [pro, setPro] = useState<ProfessionalProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [county, setCounty] = useState<string>('Nairobi');
  const [preferredDate, setPreferredDate] = useState('2026-12-04');
  const [scopeDescription, setScopeDescription] = useState('');
  const [contactPreference, setContactPreference] = useState<'Platform Inbox' | 'Phone Call' | 'WhatsApp Handoff'>('Platform Inbox');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    apiClient
      .getProfessionalBySlug(slug)
      .then((res) => {
        setPro(res.data);
        setCounty(res.data.county);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const handleServiceEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pro) return;
    setError(null);
    if (!user) {
      await quickSignInDemo('buyer@demo.jijenge.co.ke');
    }
    setSubmitting(true);
    try {
      const res = await apiClient.createEnquiry({
        targetType: 'professional',
        targetId: pro.id,
        county,
        preferredDate,
        scopeDescription,
        contactPreference,
        consentGiven: consent,
      });
      setSentNote(
        res.data.handoff?.handoffNote ??
          `Service enquiry sent to ${pro.fullName}. Check Dashboard Messages for updates.`,
      );
      setScopeDescription('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Please complete all required fields and consent.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-80 bg-[#F2F4F1] rounded-md animate-pulse" />
      </div>
    );
  }

  if (!pro) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-[#202B28]">Professional profile not found</h1>
        <Link to="/professionals" className="text-sm font-semibold text-[#245A45] hover:underline mt-3 inline-block">
          Back to Directory
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/professionals"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#202B28]/75 hover:text-[#245A45] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Professionals Directory
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Profile & Transparency */}
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#F2F4F1]">
                <SafeImage src={pro.imageUrl} alt={pro.fullName} className="w-full h-full object-cover" />
              </div>
              <div className="sm:col-span-7 p-6 space-y-3">
                <div className="text-xs text-[#202B28]/60 flex items-center gap-2">
                  <span className="font-semibold text-[#245A45]">{pro.trade}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{pro.yearsExperience} yrs exp</span>
                  <span aria-hidden="true">·</span>
                  <span>{pro.availability}</span>
                </div>
                <h1 className="font-display font-bold text-2xl text-[#202B28]">{pro.fullName}</h1>
                <p className="text-sm text-[#202B28]/80">{pro.headline}</p>
                <div className="flex items-center gap-1.5 text-xs text-[#202B28]/70 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#245A45]" />
                  <span>Based in {pro.county} · Covers: {pro.serviceAreas.join(', ')}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-[#202B28]">About & Services Offered</h2>
            <p className="text-sm text-[#202B28]/80 leading-relaxed">{pro.bio}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="border border-[#E2E6E0] rounded-md p-4 bg-white">
                <h3 className="text-xs font-semibold text-[#202B28]/65 mb-2">Key Skills</h3>
                <ul className="space-y-1.5 text-sm text-[#202B28]">
                  {pro.skills.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-[#E2E6E0] rounded-md p-4 bg-white">
                <h3 className="text-xs font-semibold text-[#202B28]/65 mb-2">Services Offered</h3>
                <ul className="space-y-1.5 text-sm text-[#202B28]">
                  {pro.servicesOffered.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Transparent Verification Table */}
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-[#202B28]">
              Trust & Credential Transparency (Demo)
            </h2>
            <p className="text-xs text-[#202B28]/70">
              Jijenge separates what was actually checked from what a label does not guarantee. Demo profiles have not undergone live independent vetting.
            </p>
            <div className="border border-[#E2E6E0] rounded-md divide-y divide-[#E2E6E0] bg-white">
              {pro.verificationChecks.map((check) => (
                <div key={check.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#245A45]">
                      <ShieldCheck className="w-4 h-4" />
                      {check.label}
                    </span>
                    <span className="text-xs font-mono text-[#202B28]/55 tabular-nums">{check.checkedAt}</span>
                  </div>
                  <p className="text-xs text-[#202B28]/80">
                    <strong>Evidence reviewed:</strong> {check.evidenceChecked}
                  </p>
                  <p className="text-xs text-[#202B28]/65">
                    <strong>What it does NOT mean:</strong> {check.whatItDoesNotMean}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Portfolio */}
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-[#202B28]">Sample Portfolio</h2>
            {pro.portfolioItems.length === 0 ? (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 text-sm text-[#202B28]/70">
                No portfolio photographs uploaded for this illustrative profile yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pro.portfolioItems.map((item) => (
                  <div key={item.id} className="border border-[#E2E6E0] rounded-md overflow-hidden bg-white">
                    <div className="aspect-[4/3] bg-[#F2F4F1]">
                      <SafeImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3.5">
                      <div className="text-xs text-[#245A45] font-medium">{item.location}</div>
                      <div className="font-display font-semibold text-sm text-[#202B28] mt-0.5">{item.title}</div>
                      <p className="text-xs text-[#202B28]/70 mt-1">{item.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Demo Reviews */}
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-[#202B28]">
              Illustrative Client Feedback (Demo)
            </h2>
            {pro.demoReviews.length === 0 ? (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-5 text-xs text-[#202B28]/70">
                No verified interaction feedback recorded yet for this demo profile.
              </div>
            ) : (
              <div className="space-y-3">
                {pro.demoReviews.map((rev) => (
                  <div key={rev.id} className="border border-[#E2E6E0] rounded-md p-4 bg-white">
                    <div className="flex items-center justify-between text-xs text-[#202B28]/60 mb-1">
                      <span className="font-semibold text-[#202B28]">{rev.reviewerName}</span>
                      <span className="font-mono tabular-nums">{rev.date}</span>
                    </div>
                    <div className="text-xs text-[#245A45] mb-1.5">{rev.projectType}</div>
                    <p className="text-sm text-[#202B28]/80">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Request a Service Form */}
        <aside className="lg:col-span-5 bg-white border border-[#E2E6E0] rounded-md p-6 lg:sticky lg:top-20 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#202B28]">Request a Service</h2>
          <p className="text-xs text-[#202B28]/70">
            Share your site county, target start date, and work scope with {pro.fullName}.
          </p>

          {sentNote ? (
            <div className="bg-[#F2F4F1] border border-[#245A45]/30 rounded-md p-4 space-y-3">
              <div className="flex items-start gap-2 text-sm text-[#245A45] font-medium">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{sentNote}</span>
              </div>
              <button
                type="button"
                onClick={() => setSentNote(null)}
                className="text-xs font-semibold text-[#202B28] underline"
              >
                Send another enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleServiceEnquiry} className="space-y-4" noValidate>
              {error && (
                <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-md p-3">
                  {error}
                </div>
              )}
              <div>
                <label htmlFor="srv-county" className="block text-xs font-semibold text-[#202B28] mb-1">
                  Project County
                </label>
                <select
                  id="srv-county"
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
                <label htmlFor="srv-date" className="block text-xs font-semibold text-[#202B28] mb-1">
                  Preferred Start / Inspection Date
                </label>
                <input
                  id="srv-date"
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="srv-scope" className="block text-xs font-semibold text-[#202B28] mb-1">
                  Job Location & Scope Description *
                </label>
                <textarea
                  id="srv-scope"
                  rows={4}
                  required
                  value={scopeDescription}
                  onChange={(e) => setScopeDescription(e.target.value)}
                  placeholder="Describe the build phase, site area, and what work needs to be quoted..."
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="srv-pref" className="block text-xs font-semibold text-[#202B28] mb-1">
                  Contact Preference
                </label>
                <select
                  id="srv-pref"
                  value={contactPreference}
                  onChange={(e) => setContactPreference(e.target.value as typeof contactPreference)}
                  className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                >
                  <option value="Platform Inbox">Platform Inbox</option>
                  <option value="Phone Call">Phone Call</option>
                  <option value="WhatsApp Handoff">Log WhatsApp Handoff</option>
                </select>
              </div>
              <label className="flex items-start gap-2 text-xs text-[#202B28]/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#245A45]"
                />
                <span>I consent to sharing this service enquiry with {pro.fullName}.</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full px-5 py-3 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors"
              >
                {submitting ? 'Sending Enquiry...' : 'Request a Service'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
