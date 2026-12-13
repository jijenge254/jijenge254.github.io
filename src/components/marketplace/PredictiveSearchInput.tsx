import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Layers, Loader2, Search, TrendingUp } from 'lucide-react';
import { usePredictiveSearch } from '../../hooks/usePredictiveSearch';
import type { Category, PredictiveSearchSuggestion, ProductListing } from '../../shared/types';

interface PredictiveSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectSuggestion: (suggestion: PredictiveSearchSuggestion) => void;
  products: ProductListing[];
  categories: Category[];
  placeholder?: string;
  inputId?: string;
  ariaLabel?: string;
  className?: string;
  enableRemoteSuggestions?: boolean;
}

export function PredictiveSearchInput({
  value,
  onChange,
  onSelectSuggestion,
  products,
  categories,
  placeholder = 'Search cement, rebar, roofing, doors, supplier...',
  inputId = 'predictive-search-input',
  ariaLabel = 'Search construction materials and categories',
  className = '',
  enableRemoteSuggestions = true,
}: PredictiveSearchInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading } = usePredictiveSearch({
    query: value,
    products,
    categories,
    limit: 7,
    enabled: enableRemoteSuggestions && open,
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      if (chosen) {
        onSelectSuggestion(chosen);
        setOpen(false);
        setActiveIndex(-1);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="flex items-center gap-2 bg-white border border-[#D7DDD5] focus-within:border-[#245A45] rounded-sm px-3 py-2.5">
        <Search className="w-4 h-4 text-[#202B28]/45 shrink-0" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-autocomplete="list"
          aria-controls={`${inputId}-listbox`}
          aria-label={ariaLabel}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full text-sm text-[#202B28] placeholder:text-[#202B28]/45 focus:outline-none bg-transparent"
        />
        {isLoading && open && (
          <Loader2 className="w-3.5 h-3.5 text-[#245A45] animate-spin shrink-0" aria-label="Updating suggestions" />
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul
          id={`${inputId}-listbox`}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-[#D7DDD5] rounded-md shadow-lg overflow-hidden divide-y divide-[#F2F4F1]"
        >
          <li className="px-3 py-1.5 bg-[#F2F4F1] text-[11px] font-semibold text-[#202B28]/65 flex items-center justify-between">
            <span>
              {value.trim() ? 'Matching Categories, Popular Terms & Materials' : 'Popular Construction Searches & Categories'}
            </span>
            {isLoading && <span className="text-[10px] text-[#245A45]">Updating…</span>}
          </li>
          {suggestions.map((item, idx) => {
            const isHighlighted = idx === activeIndex;
            return (
              <li key={item.id} role="option" aria-selected={isHighlighted}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectSuggestion(item);
                    setOpen(false);
                    setActiveIndex(-1);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isHighlighted ? 'bg-[#F2F4F1]' : 'hover:bg-[#F2F4F1]/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.kind === 'category' ? (
                      <Layers className="w-4 h-4 text-[#245A45] shrink-0" />
                    ) : item.kind === 'popular' ? (
                      <TrendingUp className="w-4 h-4 text-[#E97936] shrink-0" />
                    ) : (
                      <Search className="w-4 h-4 text-[#202B28]/50 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#202B28] truncate">{item.label}</div>
                      <div className="text-xs text-[#202B28]/60 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#245A45] shrink-0 whitespace-nowrap">
                    {item.kind === 'category' ? 'Filter Category' : item.kind === 'product' ? 'View Item' : 'Search'}
                    <ArrowUpRight className="w-3 h-3" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
