import React, { useEffect, useState } from 'react';
import { BookOpen, Info, ShieldCheck } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import type { EducationArticle } from '../shared/types';
import { SafeImage } from '../components/common/SafeImage';

export function EducationPage() {
  const [articles, setArticles] = useState<EducationArticle[]>([]);
  const [selected, setSelected] = useState<EducationArticle | null>(null);

  useEffect(() => {
    apiClient.getEducationArticles().then((res) => setArticles(res.data));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="pb-6 border-b border-[#E2E6E0]">
        <p className="text-xs font-semibold text-[#245A45] mb-1">
          Construction Knowledge & Guides · Illustrative Editorial Content
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
          Build Better Decisions With Practical Guidance
        </h1>
        <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
          Material selection basics, quotation comparison checklists, and regulatory transparency for Kenyan residential and commercial projects.
        </p>
      </div>

      {/* Article Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {articles.map((article) => (
          <article key={article.id} className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-[#F2F4F1]">
              <SafeImage src={article.imageUrl} alt={article.title} className="w-full h-full object-cover" />
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <div className="text-xs text-[#202B28]/60 mb-1.5">
                <span className="font-semibold text-[#245A45]">{article.category}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{article.publishedDate}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{article.readTime}</span>
              </div>
              <h2 className="font-display font-bold text-lg text-[#202B28]">{article.title}</h2>
              <p className="text-sm text-[#202B28]/75 mt-2 flex-1">{article.intro}</p>
              <button
                type="button"
                onClick={() => setSelected(article)}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#245A45] hover:underline self-start"
              >
                <BookOpen className="w-4 h-4" />
                Read Article
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Article Reader Drawer/Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7DDD5] rounded-md max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs font-semibold text-[#245A45]">
                {selected.category} · {selected.publishedDate}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-xs font-semibold text-[#202B28]/65 hover:text-[#202B28]"
              >
                Close
              </button>
            </div>
            <h2 className="font-display font-bold text-2xl text-[#202B28]">{selected.title}</h2>
            <div className="space-y-3 text-sm text-[#202B28]/85 leading-relaxed">
              {selected.body.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-3.5 text-xs text-[#202B28]/75 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
              <span>{selected.disclaimer}</span>
            </div>
          </div>
        </div>
      )}

      {/* Trust, Privacy & Terms Section */}
      <section id="trust" className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#245A45] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display font-bold text-xl text-[#202B28]">
              Trust, Verification Transparency & Terms Overview
            </h2>
            <p className="text-sm text-[#202B28]/75 mt-1 max-w-3xl">
              Construction projects involve real money and structural safety. Jijenge labels verification evidence explicitly so buyers know what was checked and what remains their responsibility to verify on site.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#202B28]/80">
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
            <h3 className="font-display font-semibold text-sm text-[#202B28]">Contact & Identity Checks</h3>
            <p>
              Phone verification confirms an active line; identity review confirms a document was inspected. Neither guarantees future pricing or workmanship.
            </p>
          </div>
          <div className="bg-white border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
            <h3 className="font-display font-semibold text-sm text-[#202B28]">Business & Credential Checks</h3>
            <p>
              Checking a business permit or NCA contractor licence does not constitute government endorsement or statutory project certification.
            </p>
          </div>
          <div id="terms" className="bg-white border border-[#E2E6E0] rounded-md p-4 space-y-1.5">
            <h3 className="font-display font-semibold text-sm text-[#202B28]">Data Protection & Privacy</h3>
            <p>
              Enquiries require explicit consent and are routed only to matched providers. Contact details are never broadcast to unrelated listings.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
