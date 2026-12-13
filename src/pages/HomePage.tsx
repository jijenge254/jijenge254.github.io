import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  HardHat,
  Truck,
  Wrench,
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import {
  KENYAN_COUNTIES,
  type Category,
  type FeaturedProjectShowcase,
  type PredictiveSearchSuggestion,
  type ProductListing,
  type ProfessionalProfile,
} from '../shared/types';
import { SafeImage } from '../components/common/SafeImage';
import { ProductCard } from '../components/marketplace/ProductCard';
import { PredictiveSearchInput } from '../components/marketplace/PredictiveSearchInput';
import { ProfessionalCard } from '../components/professionals/ProfessionalCard';

const CATEGORY_SHORTCUTS = [
  {
    title: 'Building Materials',
    subtitle: 'Cement, rebar, roofing, tiles & doors',
    to: '/marketplace',
    icon: Building2,
  },
  {
    title: 'Fundis & Professionals',
    subtitle: 'Masons, engineers, architects & plumbers',
    to: '/professionals',
    icon: HardHat,
  },
  {
    title: 'Equipment & Machinery',
    subtitle: 'Excavators, mixers, scaffolding & compactors',
    to: '/equipment',
    icon: Wrench,
  },
  {
    title: 'Transport & Delivery',
    subtitle: 'Site haulage & regional hardware dispatch',
    to: '/marketplace?deliveryOnly=true',
    icon: Truck,
  },
  {
    title: 'Construction Jobs',
    subtitle: 'Free trade & supervision opportunities',
    to: '/jobs',
    icon: Briefcase,
  },
  {
    title: 'Design & Education',
    subtitle: 'Material guides, cost planning & NCA basics',
    to: '/education',
    icon: BookOpen,
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Discover what you need',
    description: 'Search materials, skilled trades, or hireable machinery filtered by Kenyan county and availability.',
  },
  {
    step: '02',
    title: 'Connect with the right people',
    description: 'Send a structured brief only to relevant local suppliers or professionals—never broadcast blindly.',
  },
  {
    step: '03',
    title: 'Compare offers and agree',
    description: 'Review unit rates, delivery charges, lead times, and terms side-by-side in KES.',
  },
  {
    step: '04',
    title: 'Move your project forward',
    description: 'Track stages, material requirements, and enquiries inside one organised project space.',
  },
];

const WHY_JIJENGE = [
  {
    title: 'Multiple suppliers in one place',
    body: 'Browse indicative prices and stock status across regional hardware depots without dozens of phone calls.',
  },
  {
    title: 'Easier professional discovery',
    body: 'Filter fundis, engineers, and contractors by county coverage, trade experience, and work samples.',
  },
  {
    title: 'More convenient quotations',
    body: 'Capture quantity, delivery county, and target date once, then compare supplier replies cleanly.',
  },
  {
    title: 'Transparent trust levels',
    body: 'Every badge explains exactly what was checked—such as phone or business details—and what it does not guarantee.',
  },
  {
    title: 'Greater visibility for businesses',
    body: 'Hardware stores and equipment yards maintain structured storefronts and respond to serious buyer briefs.',
  },
  {
    title: 'More organised project decisions',
    body: 'Keep drawings notes, material lists, and quote requests connected to your build milestones.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCounty, setSearchCounty] = useState('All Counties');
  const [allProducts, setAllProducts] = useState<ProductListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [professionals, setProfessionals] = useState<ProfessionalProfile[]>([]);
  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProjectShowcase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.products.list(),
      apiClient.products.listCategories(),
      apiClient.professionals.list(),
      apiClient.editorial.listFeaturedProjects(),
    ])
      .then(([prodRes, catRes, proRes, fpRes]) => {
        setAllProducts(prodRes.data);
        setCategories(catRes.data);
        setProfessionals(proRes.data.slice(0, 3));
        setFeaturedProjects(fpRes.data.slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, []);

  const products = allProducts.slice(0, 4);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (searchCounty !== 'All Counties') params.set('county', searchCounty);
    navigate(`/marketplace${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleSelectSuggestion = (suggestion: PredictiveSearchSuggestion) => {
    if (suggestion.kind === 'product' && suggestion.productSlug) {
      navigate(`/products/${suggestion.productSlug}`);
      return;
    }
    const params = new URLSearchParams();
    if (suggestion.kind === 'category' && suggestion.categoryName) {
      params.set('category', suggestion.categoryName);
    } else if (suggestion.queryValue) {
      params.set('q', suggestion.queryValue);
      if (suggestion.categoryName) params.set('category', suggestion.categoryName);
    }
    if (searchCounty !== 'All Counties') params.set('county', searchCounty);
    navigate(`/marketplace${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-[#E2E6E0] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#245A45] mb-3">
                Kenya Construction Connection Platform ·
              </p>
              <h1 className="font-display font-bold text-[#202B28] text-[clamp(2.25rem,4vw,3.35rem)] leading-[1.08] tracking-tight text-balance">
                Everything your build needs. One connected place.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-[#202B28]/75 max-w-2xl leading-relaxed">
                Find construction materials, discover skilled professionals, compare supplier offers, and move your project forward with confidence.
              </p>

              {/* Prominent Predictive Search Interface */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-7 p-2 bg-[#F2F4F1] border border-[#D7DDD5] rounded-md flex flex-col sm:flex-row gap-2"
              >
                <div className="flex-1">
                  <label htmlFor="hero-search-input" className="sr-only">
                    What are you looking for?
                  </label>
                  <PredictiveSearchInput
                    inputId="hero-search-input"
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onSelectSuggestion={handleSelectSuggestion}
                    products={allProducts}
                    categories={categories}
                    placeholder="What are you looking for? (e.g. cement, rebar, roofing)"
                    ariaLabel="Search construction materials and categories"
                  />
                </div>

                <div className="sm:w-48 bg-white border border-[#E2E6E0] rounded-sm px-3 py-2.5">
                  <label htmlFor="hero-county-select" className="sr-only">
                    Location or county
                  </label>
                  <select
                    id="hero-county-select"
                    value={searchCounty}
                    onChange={(e) => setSearchCounty(e.target.value)}
                    className="w-full text-sm text-[#202B28] bg-transparent focus:outline-none"
                  >
                    <option value="All Counties">All Counties</option>
                    {KENYAN_COUNTIES.map((county) => (
                      <option key={county} value={county}>{county}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </form>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/marketplace"
                  className="px-5 py-3 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  Explore Marketplace
                </Link>
                <Link
                  to="/projects?new=1"
                  className="px-5 py-3 bg-white border border-[#D7DDD5] hover:border-[#245A45] text-[#202B28] text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  Start a Project
                </Link>
                <Link
                  to="/request-quote"
                  className="px-4 py-3 text-sm font-semibold text-[#245A45] hover:underline whitespace-nowrap"
                >
                  Request a Quote →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-md overflow-hidden border border-[#E2E6E0] bg-[#F2F4F1] relative">
                <SafeImage
                  src="/src/assets/images/hero_kenya_build_1794919199710.jpg"
                  alt="Modern residential concrete and timber construction build in Nairobi, Kenya"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#202B28]/95 via-[#202B28]/75 to-transparent p-5 text-white">
                  <div className="text-xs font-medium text-white/90">
                    Connect people · Simplify construction · Create value
                  </div>
                  <div className="text-sm font-display font-semibold mt-0.5 text-white">
                    Every build begins with a connection.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Discovery Shortcuts */}
      <section className="bg-[#F2F4F1] border-b border-[#E2E6E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display font-bold text-xl text-[#202B28]">Start with what your site needs</h2>
              <p className="text-sm text-[#202B28]/70 mt-1">
                Direct entry points for buyers, contractors, suppliers, and skilled trades.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORY_SHORTCUTS.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.title}
                  to={cat.to}
                  className="group bg-white border border-[#E2E6E0] hover:border-[#245A45] rounded-md p-4 flex items-start gap-3.5 transition-colors"
                >
                  <div className="w-10 h-10 rounded-md bg-[#F2F4F1] group-hover:bg-[#245A45] text-[#245A45] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-semibold text-sm text-[#202B28] group-hover:text-[#245A45]">
                      {cat.title}
                    </div>
                    <p className="text-xs text-[#202B28]/70 mt-0.5">{cat.subtitle}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#202B28]/35 group-hover:text-[#245A45] shrink-0 mt-1" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Marketplace */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-semibold text-[#245A45] mb-1">
              Illustrative Demo Catalogue
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
              Featured Building Materials
            </h2>
            <p className="text-sm text-[#202B28]/70 mt-1">
              Compare indicative KES pricing, stock status, and request quotations directly from suppliers.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#245A45] hover:underline whitespace-nowrap"
          >
            Browse all materials <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Professional Discovery */}
      <section className="bg-[#F2F4F1] border-y border-[#E2E6E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-xs font-semibold text-[#245A45] mb-1">
                Illustrative Demo Profiles
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
                Skilled Fundis & Construction Professionals
              </h2>
              <p className="text-sm text-[#202B28]/70 mt-1">
                Review service coverage, work samples, and transparent credential status before making an enquiry.
              </p>
            </div>
            <Link
              to="/professionals"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#245A45] hover:underline whitespace-nowrap"
            >
              Explore directory <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {professionals.map((pro) => (
              <ProfessionalCard key={pro.id} pro={pro} />
            ))}
          </div>
        </div>
      </section>

      {/* Featured Projects & Inspiration */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
              Featured Projects & Architectural Inspiration
            </h2>
            <p className="text-sm text-[#202B28]/70 mt-1">
              Illustrative builds showing material combinations across Kenyan counties.
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#245A45] hover:underline whitespace-nowrap"
          >
            Organise your project <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredProjects.map((fp) => (
            <article key={fp.id} className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F2F4F1]">
                <SafeImage src={fp.imageUrl} alt={fp.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="text-xs text-[#202B28]/60 mb-1">
                  <span className="font-medium text-[#245A45]">{fp.projectType}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{fp.location}</span>
                </div>
                <h3 className="font-display font-semibold text-base text-[#202B28]">{fp.title}</h3>
                <p className="text-sm text-[#202B28]/75 mt-2 flex-1">{fp.summary}</p>
                <div className="mt-4 pt-3 border-t border-[#F2F4F1] flex items-center justify-between">
                  <span className="text-xs text-[#202B28]/60 truncate">
                    {fp.materialsUsed.slice(0, 2).join(' · ')}
                  </span>
                  <Link
                    to="/projects"
                    className="text-xs font-semibold text-[#245A45] hover:underline whitespace-nowrap ml-2"
                  >
                    View Project
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How Jijenge Works */}
      <section className="bg-[#F2F4F1] border-y border-[#E2E6E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-2xl mb-8">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
              How Jijenge works
            </h2>
            <p className="text-sm text-[#202B28]/75 mt-1.5">
              A structured workflow built around real construction procurement decisions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="bg-white border border-[#E2E6E0] rounded-md p-5">
                <div className="font-mono text-xs font-semibold text-[#E97936] mb-2">{item.step}</div>
                <h3 className="font-display font-semibold text-base text-[#202B28] mb-2">{item.title}</h3>
                <p className="text-sm text-[#202B28]/75 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Jijenge */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28] text-balance">
              Why build with Jijenge
            </h2>
            <p className="text-sm text-[#202B28]/75 mt-3 leading-relaxed">
              Designed for Kenyan homeowners, contractors, hardware suppliers, and skilled trades who value clarity over guesswork.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/auth/register"
                className="px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md transition-colors"
              >
                Join the Platform
              </Link>
              <Link
                to="/quotes"
                className="px-4 py-2.5 border border-[#D7DDD5] text-[#202B28] text-sm font-semibold rounded-md hover:bg-[#F2F4F1]"
              >
                Try Quote Comparison
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {WHY_JIJENGE.map((point) => (
              <div key={point.title} className="border border-[#E2E6E0] rounded-md p-5 bg-white">
                <h3 className="font-display font-semibold text-base text-[#202B28]">{point.title}</h3>
                <p className="text-sm text-[#202B28]/75 mt-1.5 leading-relaxed">{point.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
