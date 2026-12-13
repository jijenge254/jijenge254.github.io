import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export function Footer({ onReplayIntro }: { onReplayIntro?: () => void }) {
  const [email, setEmail] = useState('');
  const [subscribedMsg, setSubscribedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setSubscribedMsg('Thank you. Prototype newsletter preference noted for this session.');
    setEmail('');
  };

  return (
    <footer className="bg-[#202B28] text-white border-t border-[#2E3C38] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand Summary + Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 font-display font-bold text-xl tracking-tight text-white">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="9" height="9" stroke="#53B18A" strokeWidth="2.2" />
                <rect x="13" y="2" width="9" height="9" fill="#245A45" />
                <rect x="2" y="13" width="9" height="9" fill="#E97936" />
                <rect x="13" y="13" width="9" height="9" stroke="#FFFFFF" strokeWidth="2.2" />
              </svg>
              <span>JIJENGE</span>
            </Link>
            <p className="text-sm text-white/75 leading-relaxed max-w-sm">
              Building connections. Creating possibilities. Moving construction forward.
            </p>
            <form onSubmit={handleSubscribe} className="pt-2 max-w-sm" noValidate>
              <label htmlFor="footer-newsletter" className="block text-xs font-medium text-white/80 mb-2">
                Updates on Kenyan pilot launches & supplier tools
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-newsletter"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.co.ke"
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-white/10 border border-white/15 rounded-md text-white placeholder:text-white/45 focus:outline-none focus:border-[#53B18A]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#245A45] hover:bg-[#2F7359] text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Subscribe
                </button>
              </div>
              {errorMsg && <p className="text-xs text-[#E97936] mt-1.5">{errorMsg}</p>}
              {subscribedMsg && <p className="text-xs text-[#7DD3AF] mt-1.5">{subscribedMsg}</p>}
            </form>
          </div>

          {/* 4 Navigation Columns */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
            <div>
              <h3 className="text-xs font-semibold text-white/60 mb-3">Explore</h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/marketplace" className="hover:text-white transition-colors">Marketplace</Link></li>
                <li><Link to="/marketplace" className="hover:text-white transition-colors">Materials</Link></li>
                <li><Link to="/professionals" className="hover:text-white transition-colors">Professionals</Link></li>
                <li><Link to="/equipment" className="hover:text-white transition-colors">Equipment</Link></li>
                <li><Link to="/jobs" className="hover:text-white transition-colors">Jobs</Link></li>
                <li><Link to="/projects" className="hover:text-white transition-colors">Projects</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white/60 mb-3">For Businesses</h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/auth/register?role=supplier" className="hover:text-white transition-colors">Become a Supplier</Link></li>
                <li><Link to="/auth/register?role=professional" className="hover:text-white transition-colors">List Your Services</Link></li>
                <li><Link to="/payments" className="hover:text-white transition-colors">Business Solutions</Link></li>
                <li><Link to="/jijenge/supplier" className="hover:text-white transition-colors">Provider Workspace</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white/60 mb-3">Resources</h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/education" className="hover:text-white transition-colors">Construction Guides</Link></li>
                <li><Link to="/education" className="hover:text-white transition-colors">Learning</Link></li>
                <li><Link to="/projects" className="hover:text-white transition-colors">Inspiration</Link></li>
                <li><Link to="/quotes" className="hover:text-white transition-colors">Help & RFQ Guide</Link></li>
                <li><Link to="/education" className="hover:text-white transition-colors">FAQs</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white/60 mb-3">Company & Policies</h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li><Link to="/legal#privacy" className="hover:text-white transition-colors">Privacy & Trust</Link></li>
                <li><Link to="/legal#terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
                <li><Link to="/legal#trust" className="hover:text-white transition-colors">Verification Standards</Link></li>
                <li><Link to="/legal#security" className="hover:text-white transition-colors">Security & Compliance</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Mandatory Ma Creatives Studio Signature */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/65">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>© 2026 Jijenge. All rights reserved.</span>
            <span aria-hidden="true">·</span>
            <span>Interactive Product Prototype · Illustrative Kenyan Demo Data</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-white/80">
            {onReplayIntro && (
              <>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="text-xs font-medium text-[#7DD3AF] hover:underline whitespace-nowrap"
                >
                  Replay 3D Intro
                </button>
                <span aria-hidden="true" className="text-white/35">|</span>
              </>
            )}
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 bg-[#E97936] inline-block" aria-hidden="true" />
              Built with purpose by Ma Creatives Studio.
            </span>
            <span aria-hidden="true" className="text-white/35">|</span>
            <span className="text-white/65">A Ma Creatives Studio Product</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
