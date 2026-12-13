import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';

const INTRO_SLIDES = [
  {
    index: '01',
    title: 'Modular Kenyan Construction',
    subtitle: 'Every build begins with a trusted connection across materials, trades, and site timelines.',
    image: '/src/assets/images/intro_3d_kenya_build_1794922451529.jpg',
    alt: '3D isometric architectural render of modular Kenyan residential construction',
  },
  {
    index: '02',
    title: 'Verified Hardware & Materials',
    subtitle: 'Compare KES landed costs from county-matched suppliers with zero phone-number blasts.',
    image: '/src/assets/images/intro_3d_materials_hub_1794922451767.jpg',
    alt: '3D isometric render of curated cement, steel rebar, roofing sheets, and architectural plans',
  },
  {
    index: '03',
    title: 'Stage-Matched Professionals & Sites',
    subtitle: 'Connect architects, masons, engineers, and equipment partners inside one project workspace.',
    image: '/src/assets/images/project_modern_residence_1794919201904.jpg',
    alt: 'Contemporary Kenyan concrete and timber residential building',
  },
];

const SLIDE_INTERVAL_MS = 4000;

interface JijengeIntroLoaderProps {
  visible: boolean;
  onComplete: () => void;
}

export function JijengeIntroLoader({ visible, onComplete }: JijengeIntroLoaderProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
  }, []);

  useEffect(() => {
    if (!visible) return;
    setSlideIdx(0);
    setAutoPlay(true);
  }, [visible]);

  useEffect(() => {
    if (!visible || !autoPlay || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % INTRO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [visible, autoPlay, prefersReducedMotion]);

  if (!visible) return null;

  const currentSlide = INTRO_SLIDES[slideIdx];
  const progressPct = Math.round(((slideIdx + 1) / INTRO_SLIDES.length) * 100);

  return (
    <div
      className="fixed inset-0 z-[100] bg-white flex flex-col justify-between overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Jijenge 3D platform landing experience"
      data-testid="jijenge-intro-loader"
    >
      {/* Top Architectural Header */}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-3">
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={prefersReducedMotion ? '' : 'transition-transform duration-500'}
          >
            <rect x="2" y="2" width="9" height="9" stroke="#245A45" strokeWidth="2.2" />
            <rect x="13" y="2" width="9" height="9" fill="#245A45" />
            <rect x="2" y="13" width="9" height="9" fill="#E97936" />
            <rect x="13" y="13" width="9" height="9" stroke="#202B28" strokeWidth="2.2" />
          </svg>
          <div>
            <div className="font-display font-bold text-xl tracking-tight text-[#202B28]">JIJENGE</div>
            <div className="text-xs text-[#245A45] font-medium">Every build begins with a connection.</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onComplete}
          data-testid="access-jijenge-top-btn"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#245A45] hover:bg-[#1C4736] text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap"
        >
          Access the Jijenge Platform
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center 3D Architectural Landing Stage */}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="font-mono text-xs font-semibold text-[#E97936] tabular-nums">
            {currentSlide.index} / 0{INTRO_SLIDES.length} · Kenyan Construction Ecosystem
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#202B28] leading-[1.12] text-balance transition-opacity duration-300">
            {currentSlide.title}
          </h1>
          <p className="text-sm sm:text-base text-[#202B28]/75 leading-relaxed">
            {currentSlide.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onComplete}
              data-testid="access-jijenge-hero-btn"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap shadow-sm"
            >
              Access the Jijenge Platform
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#202B28]/75 pt-1">
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#245A45] shrink-0" />
              <span>KES Landed Quote Comparison</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#245A45] shrink-0" />
              <span>Kenya DPA Contact Safeguards</span>
            </li>
          </ul>

          {/* Interactive Slide Selector Cards */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            {INTRO_SLIDES.map((s, idx) => (
              <button
                key={s.index}
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setSlideIdx(idx);
                }}
                className={`p-2.5 rounded-md border text-xs text-left transition-colors ${
                  idx === slideIdx
                    ? 'bg-[#245A45] text-white border-[#245A45]'
                    : 'bg-[#F2F4F1] text-[#202B28]/80 border-[#E2E6E0] hover:border-[#245A45]/45'
                }`}
              >
                <div className="font-mono text-[10px] opacity-80">{s.index}</div>
                <div className="font-semibold truncate mt-0.5">{s.title.split(' ')[0]}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 3D Perspective Framed Render */}
        <div className="lg:col-span-7" style={{ perspective: '1200px' }}>
          <div
            className="aspect-[16/9] rounded-md overflow-hidden border border-[#D7DDD5] bg-[#F2F4F1] shadow-sm relative transition-transform duration-500"
            style={
              prefersReducedMotion
                ? undefined
                : { transform: `rotateY(${slideIdx === 0 ? '-2deg' : slideIdx === 1 ? '0deg' : '2deg'})` }
            }
          >
            <SafeImage
              src={currentSlide.image}
              alt={currentSlide.alt}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#202B28]/90 via-[#202B28]/50 to-transparent px-5 py-4 text-white flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-white/95">
                Connect People · Simplify Construction · Create Value
              </span>
              <span className="font-mono text-xs tabular-nums text-white/85 shrink-0">
                Scene {slideIdx + 1} / {INTRO_SLIDES.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Architectural Footer Strip */}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-8 pb-6 space-y-2">
        <div className="flex items-center justify-between text-xs text-[#202B28]/65">
          <span>Interactive 3D Architectural Preview · Ma Creatives Studio</span>
          <span className="font-mono tabular-nums font-semibold text-[#245A45]">{progressPct}%</span>
        </div>
        <div className="w-full h-1.5 bg-[#E2E6E0] rounded-sm overflow-hidden">
          <div
            className="h-full bg-[#245A45] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
