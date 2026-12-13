import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { getPortalPathForRole } from '../shared/domain';
import { KENYAN_COUNTIES, type UserRole } from '../shared/types';

const DEMO_PERSONAS: Array<{ label: string; email: string; desc: string }> = [
  { label: 'Buyer (Homeowner / Contractor)', email: 'buyer@demo.jijenge.co.ke', desc: 'Browse materials, send RFQs, compare quotes, manage projects' },
  { label: 'Supplier (Athi Hardware)', email: 'supplier@demo.jijenge.co.ke', desc: 'Receive matched RFQs, submit KES quotes, manage catalogue' },
  { label: 'Professional (Civil Engineer)', email: 'pro@demo.jijenge.co.ke', desc: 'Manage professional profile, enquiries & portfolio' },
  { label: 'Service Partner (Equipment Yard)', email: 'partner@demo.jijenge.co.ke', desc: 'Manage equipment availability & hire requests' },
  { label: 'Platform Admin (Moderation)', email: 'admin@demo.jijenge.co.ke', desc: 'Review verification queue & inspect audit logs' },
];

export function SignInPage() {
  const { signIn, quickSignInDemo } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('buyer@demo.jijenge.co.ke');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const signedIn = await signIn(email, password);
      navigate(getPortalPathForRole(signedIn.activeRole));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (demoEmail: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const signedIn = await quickSignInDemo(demoEmail);
      navigate(getPortalPathForRole(signedIn.activeRole));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-display font-bold text-2xl text-[#202B28]">Sign In to Jijenge</h1>
            <p className="text-xs text-[#202B28]/70 mt-1">
              Access your buyer projects, supplier quotation inbox, or professional profile.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-3 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold mb-1">Email</label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="login-pass" className="block text-xs font-semibold mb-1">Password</label>
              <input
                id="login-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D7DDD5] rounded-md"
              />
              <span className="text-[11px] text-[#202B28]/55 mt-1 block">Demo account password: demo1234</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full px-5 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#F2F4F1] text-xs text-[#202B28]/75">
            New to Jijenge?{' '}
            <Link to="/auth/register" className="font-semibold text-[#245A45] hover:underline">
              Create an account & choose your role
            </Link>
          </div>
        </div>

        {/* One-Click Demo Personas */}
        <div className="lg:col-span-7 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#245A45]">
            <ShieldCheck className="w-5 h-5" />
            <h2 className="font-display font-bold text-lg text-[#202B28]">
              Interactive Prototype Personas (One-Click Switch)
            </h2>
          </div>
          <p className="text-xs text-[#202B28]/75">
            Test Jijenge’s end-to-end permissions and workflows across all user groups using labelled demonstration accounts.
          </p>
          <div className="space-y-2.5">
            {DEMO_PERSONAS.map((persona) => (
              <button
                key={persona.email}
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemo(persona.email)}
                className="w-full text-left bg-white border border-[#E2E6E0] hover:border-[#245A45] rounded-md p-4 flex items-center justify-between gap-4 transition-colors"
              >
                <div>
                  <div className="font-display font-semibold text-sm text-[#202B28]">{persona.label}</div>
                  <div className="text-xs text-[#202B28]/65 mt-0.5">{persona.desc}</div>
                </div>
                <span className="px-3 py-1.5 bg-[#F2F4F1] text-[#245A45] text-xs font-semibold rounded-sm whitespace-nowrap shrink-0">
                  Enter Demo
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const ROLE_PATHWAYS: Array<{
  role: Exclude<UserRole, 'admin'>;
  title: string;
  description: string;
}> = [
  { role: 'buyer', title: 'I want to buy materials or services', description: 'Compare hardware prices, request quotes, hire pros.' },
  { role: 'supplier', title: 'I want to sell construction materials', description: 'Open a hardware storefront and reply to matched RFQs.' },
  { role: 'professional', title: 'I am a construction professional', description: 'Showcase trade skills, work samples, and availability.' },
  { role: 'service_partner', title: 'I provide construction-related services', description: 'List machinery hire, plant, or site haulage.' },
];

export function RegisterOnboardingPage() {
  const [searchParams] = useSearchParams();
  const { registerAccount } = useAuth();
  const navigate = useNavigate();

  const initialRole = searchParams.get('role') as Exclude<UserRole, 'admin'> | null;
  const [selectedRoles, setSelectedRoles] = useState<Array<Exclude<UserRole, 'admin'>>>(
    initialRole && ['buyer', 'supplier', 'professional', 'service_partner'].includes(initialRole)
      ? [initialRole]
      : ['buyer'],
  );
  const [step, setStep] = useState<1 | 2>(1);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [county, setCounty] = useState<string>('Nairobi');
  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Building Materials');
  const [trade, setTrade] = useState('Civil Engineer');
  const [yearsExperience, setYearsExperience] = useState(5);
  const [skillsSummary, setSkillsSummary] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleRole = (role: Exclude<UserRole, 'admin'>) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? (prev.length > 1 ? prev.filter((r) => r !== role) : prev) : [...prev, role],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await registerAccount({
        name,
        email,
        phone,
        county,
        roles: selectedRoles,
        consentAccepted,
        businessName: businessName || undefined,
        businessCategory: businessCategory || undefined,
        trade: trade || undefined,
        yearsExperience: Number(yearsExperience),
        skillsSummary: skillsSummary || undefined,
      });
      navigate(getPortalPathForRole(created.activeRole));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Please review your onboarding details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-white border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-[#F2F4F1]">
          <div className="text-xs font-semibold text-[#245A45]">
            Account Onboarding · Step {step} of 2
          </div>
          <h1 className="font-display font-bold text-2xl text-[#202B28] mt-1">
            {step === 1 ? 'How do you intend to use Jijenge?' : 'Complete your essential profile details'}
          </h1>
          <p className="text-xs text-[#202B28]/70 mt-1">
            One unified account supports multiple roles. Select all pathways that apply to you.
          </p>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROLE_PATHWAYS.map((pathway) => {
                const active = selectedRoles.includes(pathway.role);
                return (
                  <button
                    key={pathway.role}
                    type="button"
                    onClick={() => toggleRole(pathway.role)}
                    className={`p-4 rounded-md border text-left transition-colors ${
                      active
                        ? 'bg-[#F2F4F1] border-[#245A45]'
                        : 'bg-white border-[#E2E6E0] hover:border-[#245A45]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-[#202B28]">{pathway.title}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#245A45] shrink-0" />}
                    </div>
                    <p className="text-xs text-[#202B28]/70 mt-1.5">{pathway.description}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-6 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md"
              >
                Continue to Profile Details
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-3 text-xs">{error}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold mb-1">Full Name *</label>
                <input
                  id="reg-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold mb-1">Email Address *</label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold mb-1">Kenyan Phone Number *</label>
                <input
                  id="reg-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="reg-county" className="block text-xs font-semibold mb-1">Primary County *</label>
                <select
                  id="reg-county"
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
                >
                  {KENYAN_COUNTIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {(selectedRoles.includes('supplier') || selectedRoles.includes('service_partner')) && (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 text-xs font-semibold text-[#245A45]">
                  Business Details (Supplier / Service Partner)
                </div>
                <div>
                  <label htmlFor="reg-biz" className="block text-xs font-semibold mb-1">Business Name</label>
                  <input
                    id="reg-biz"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Kiambu Builders Depot"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="reg-bizcat" className="block text-xs font-semibold mb-1">Primary Category</label>
                  <input
                    id="reg-bizcat"
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
                  />
                </div>
              </div>
            )}

            {selectedRoles.includes('professional') && (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 text-xs font-semibold text-[#245A45]">
                  Professional Trade Details
                </div>
                <div>
                  <label htmlFor="reg-trade" className="block text-xs font-semibold mb-1">Primary Trade</label>
                  <input
                    id="reg-trade"
                    value={trade}
                    onChange={(e) => setTrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="reg-exp" className="block text-xs font-semibold mb-1">Years Experience</label>
                  <input
                    id="reg-exp"
                    type="number"
                    min={0}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-skills" className="block text-xs font-semibold mb-1">Key Skills</label>
                  <input
                    id="reg-skills"
                    value={skillsSummary}
                    onChange={(e) => setSkillsSummary(e.target.value)}
                    placeholder="e.g. Reinforced concrete, Stone masonry, Plumbing"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D7DDD5] rounded-md"
                  />
                </div>
              </div>
            )}

            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4">
              <label className="flex items-start gap-2.5 text-xs text-[#202B28]/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#245A45]"
                />
                <span>
                  I accept Jijenge’s{' '}
                  <Link to="/legal#privacy" className="text-[#245A45] font-semibold hover:underline">
                    privacy policy
                  </Link>{' '}
                  &{' '}
                  <Link to="/legal#trust" className="text-[#245A45] font-semibold hover:underline">
                    verification transparency rules
                  </Link>
                  . Verification badges only reflect submitted evidence and do not represent statutory certification.
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 text-xs font-semibold text-[#202B28] border border-[#D7DDD5] rounded-md"
              >
                ← Back to Roles
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
              >
                {submitting ? 'Creating Account...' : 'Finish Onboarding'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
