import React, { useState } from 'react';
import { Building2, Info, ShieldCheck } from 'lucide-react';
import { getVerificationExplainer } from '../../shared/domain';
import type { VerificationCheck, VerificationStatus } from '../../shared/types';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F4F1] text-[#202B28]/50 border border-[#E2E6E0] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-7 h-7 mb-1.5 text-[#245A45]/60" />
        <span className="text-xs font-medium px-3 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function TrustTransparencyBadge({
  status,
  check,
  compact = false,
}: {
  status: VerificationStatus;
  check?: VerificationCheck;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const info = check
    ? {
        label: check.label,
        evidenceChecked: check.evidenceChecked,
        whatItDoesNotMean: check.whatItDoesNotMean,
      }
    : getVerificationExplainer(status);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex items-start gap-1.5 text-xs font-medium text-[#245A45] hover:text-[#1C4736] underline decoration-[#245A45]/30 underline-offset-2 text-left leading-snug"
        aria-expanded={open}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span className={compact ? 'text-[11px]' : ''}>{info.label}</span>
        <Info className="w-3 h-3 shrink-0 opacity-70 mt-0.5" />
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-2 z-30 w-72 bg-white border border-[#D7DDD5] shadow-md rounded-md p-3.5 text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#202B28]">{info.label}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-[#202B28]/60 hover:text-[#202B28]"
              aria-label="Close trust details"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-[#202B28]/80 mb-2">
            <strong className="font-semibold text-[#245A45]">Checked:</strong> {info.evidenceChecked}
          </p>
          <p className="text-xs text-[#202B28]/70">
            <strong className="font-semibold text-[#202B28]">Important boundary:</strong> {info.whatItDoesNotMean}
          </p>
          {check?.checkedAt && (
            <p className="text-[11px] font-mono tabular-nums text-[#202B28]/55 mt-2">
              Recorded: {check.checkedAt}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
