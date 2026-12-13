import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import type { ProfessionalProfile } from '../../shared/types';
import { SafeImage, TrustTransparencyBadge } from '../common/SafeImage';

export function ProfessionalCard({ pro }: { pro: ProfessionalProfile }) {
  const primaryCheck = pro.verificationChecks[0];

  return (
    <article className="bg-white border border-[#E2E6E0] rounded-md overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <div className="aspect-[4/3] bg-[#F2F4F1] overflow-hidden">
        <Link to={`/professionals/${pro.slug}`} className="block w-full h-full">
          <SafeImage src={pro.imageUrl} alt={pro.fullName} className="w-full h-full object-cover" />
        </Link>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-[#202B28]/60 mb-1.5">
          <span className="font-semibold text-[#245A45]">{pro.trade}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{pro.yearsExperience} yrs exp (Demo)</span>
        </div>

        <Link
          to={`/professionals/${pro.slug}`}
          className="font-display font-semibold text-base text-[#202B28] hover:text-[#245A45] transition-colors"
        >
          {pro.fullName}
        </Link>

        <p className="text-sm text-[#202B28]/75 mt-1.5 line-clamp-2">{pro.headline}</p>

        <div className="mt-3 text-xs text-[#202B28]/70">
          {pro.skills.slice(0, 3).join(' · ')}
        </div>

        <div className="mt-auto pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#202B28]/70 pt-3 border-t border-[#F2F4F1]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#245A45]" />
              {pro.county}
            </span>
            <span
              className={`font-medium ${
                pro.availability === 'Available Now' ? 'text-[#245A45]' : 'text-[#202B28]/70'
              }`}
            >
              {pro.availability}
            </span>
          </div>

          <TrustTransparencyBadge
            status={primaryCheck?.level ?? 'demo_profile'}
            check={primaryCheck}
            compact
          />

          <div className="grid grid-cols-2 gap-2 pt-2">
            <Link
              to={`/professionals/${pro.slug}`}
              className="px-3 py-2 text-xs font-semibold text-center text-[#202B28] bg-[#F2F4F1] hover:bg-[#E7EBE5] rounded-md transition-colors whitespace-nowrap"
            >
              View Profile
            </Link>
            <Link
              to={`/professionals/${pro.slug}?enquire=1`}
              className="px-3 py-2 text-xs font-semibold text-center text-white bg-[#E97936] hover:bg-[#D46726] rounded-md transition-colors whitespace-nowrap"
            >
              Request Service
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
