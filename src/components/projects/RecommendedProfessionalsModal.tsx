import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, MessageSquare, ShieldAlert, X } from 'lucide-react';
import { apiClient, ApiClientError } from '../../lib/apiClient';
import type {
  ProfessionalProfile,
  ProjectRecord,
  ProjectStageName,
  StageProfessionalRecommendation,
} from '../../shared/types';
import { SafeImage, TrustTransparencyBadge } from '../common/SafeImage';

interface RecommendedProfessionalsModalProps {
  project: ProjectRecord;
  stage: ProjectStageName;
  recommendations: StageProfessionalRecommendation[];
  initialSelectedProId?: string | null;
  onClose: () => void;
  onActionCompleted?: () => void;
}

type ActionMode = 'inquiry' | 'rfq';

export function RecommendedProfessionalsModal({
  project,
  stage,
  recommendations,
  initialSelectedProId = null,
  onClose,
  onActionCompleted,
}: RecommendedProfessionalsModalProps) {
  const [selectedPro, setSelectedPro] = useState<ProfessionalProfile | null>(
    () =>
      recommendations.find((r) => r.professional.id === initialSelectedProId)?.professional ??
      recommendations[0]?.professional ??
      null,
  );
  const [mode, setMode] = useState<ActionMode>('inquiry');
  const [preferredDate, setPreferredDate] = useState('2026-12-10');
  const [scopeDescription, setScopeDescription] = useState(
    `${project.name} (${stage} stage) in ${project.town}, ${project.county}. Looking for scope review, rates, and availability.`,
  );
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('Lot');
  const [contactPreference, setContactPreference] = useState<'Platform Inbox' | 'Phone Call' | 'WhatsApp Handoff'>(
    'Platform Inbox',
  );
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSelectPro = (pro: ProfessionalProfile, nextMode: ActionMode) => {
    setSelectedPro(pro);
    setMode(nextMode);
    setError(null);
    setSuccessMsg(null);
    setScopeDescription(
      nextMode === 'inquiry'
        ? `${project.name} — ${stage} stage in ${project.town}, ${project.county}. Interested in ${pro.trade} services.`
        : `Stage labour & technical quotation for ${stage} works on ${project.name} (${project.town}, ${project.county}) involving ${pro.trade} (${pro.fullName}).`,
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPro) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'inquiry') {
        await apiClient.enquiries.create({
          targetType: 'professional',
          targetId: selectedPro.id,
          county: project.county,
          preferredDate,
          scopeDescription,
          contactPreference,
          consentGiven: consent,
        });
        setSuccessMsg(
          `Direct service inquiry sent to ${selectedPro.fullName} (${selectedPro.trade}) for the ${stage} stage.`,
        );
      } else {
        const res = await apiClient.quotes.create({
          itemNeeded: `${stage} Stage · ${selectedPro.trade} Work Package (${selectedPro.fullName})`,
          categoryName: 'Cement & Structural',
          quantity: Number(quantity),
          unit,
          county: project.county,
          town: project.town,
          requiredDeliveryDate: preferredDate,
          deliveryRequired: false,
          specifications: scopeDescription,
          contactPreference,
          consentToShareWithMatched: consent,
        });
        setSuccessMsg(
          `Stage Request for Quotation (${res.data.referenceCode}) created for ${stage} works.`,
        );
      }
      onActionCompleted?.();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Please review the form details and confirm consent.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-pros-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#D7DDD5] rounded-md max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E6E0]">
          <div>
            <div className="text-xs font-semibold text-[#245A45]">
              Stage Specialist Recommendations · {project.county}
            </div>
            <h2 id="stage-pros-modal-title" className="font-display font-bold text-xl text-[#202B28] mt-0.5">
              Recommended Professionals for {stage}
            </h2>
            <p className="text-xs text-[#202B28]/70 mt-0.5">
              Matched by stage trade requirements and county coverage. Initiate a direct inquiry or structured stage quote.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stage specialists modal"
            className="p-1.5 text-[#202B28]/65 hover:text-[#202B28] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Stage Matched Professionals List */}
          <div className="lg:col-span-6 space-y-3">
            {recommendations.length === 0 ? (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-6 text-sm text-[#202B28]/70">
                No matching demonstration profiles for this stage yet. Browse the full{' '}
                <Link to="/professionals" className="font-semibold text-[#245A45] underline">
                  Professionals Directory
                </Link>.
              </div>
            ) : (
              recommendations.map((rec) => {
                const pro = rec.professional;
                const isSelected = selectedPro?.id === pro.id;
                return (
                  <div
                    key={pro.id}
                    className={`border rounded-md p-4 transition-colors ${
                      isSelected ? 'bg-[#F2F4F1] border-[#245A45]' : 'bg-white border-[#E2E6E0]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-md overflow-hidden shrink-0 bg-[#F2F4F1]">
                        <SafeImage src={pro.imageUrl} alt={pro.fullName} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#245A45]">
                            {pro.trade} · {rec.matchPriority}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#202B28]/60">
                            {pro.yearsExperience} yrs
                          </span>
                        </div>
                        <div className="font-display font-bold text-sm text-[#202B28] mt-0.5">
                          {pro.fullName}
                        </div>
                        <div className="text-xs text-[#202B28]/70 mt-0.5">{rec.matchReason}</div>
                        <div className="flex items-center gap-2 text-[11px] text-[#202B28]/65 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {pro.county}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{pro.availability}</span>
                        </div>
                        {pro.verificationChecks[0] && (
                          <div className="mt-2">
                            <TrustTransparencyBadge
                              status={pro.verificationChecks[0].level}
                              check={pro.verificationChecks[0]}
                              compact
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-[#E2E6E0]">
                      <button
                        type="button"
                        onClick={() => handleSelectPro(pro, 'inquiry')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                          isSelected && mode === 'inquiry'
                            ? 'bg-[#245A45] text-white'
                            : 'bg-white border border-[#D7DDD5] text-[#202B28] hover:border-[#245A45]'
                        }`}
                      >
                        Direct Service Inquiry
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectPro(pro, 'rfq')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                          isSelected && mode === 'rfq'
                            ? 'bg-[#E97936] text-white'
                            : 'bg-white border border-[#D7DDD5] text-[#202B28] hover:border-[#E97936]'
                        }`}
                      >
                        Request for Quote
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Active Action Panel */}
          <div className="lg:col-span-6 bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-5 space-y-4">
            {selectedPro ? (
              <>
                <div>
                  <div className="text-xs font-semibold text-[#245A45]">
                    {mode === 'inquiry' ? 'Direct Service Inquiry' : 'Stage Request for Quotation'}
                  </div>
                  <h3 className="font-display font-bold text-base text-[#202B28] mt-0.5">
                    {selectedPro.fullName} ({selectedPro.trade})
                  </h3>
                  <p className="text-xs text-[#202B28]/70 mt-0.5">{selectedPro.headline}</p>
                </div>

                {successMsg ? (
                  <div className="bg-white border border-[#245A45]/30 rounded-md p-4 space-y-3">
                    <div className="flex items-start gap-2.5 text-xs text-[#245A45]">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-semibold text-sm text-[#202B28]">Request Recorded</div>
                        <p className="text-[#202B28]/80 mt-1">{successMsg}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={mode === 'rfq' ? '/quotes' : '/dashboard'}
                        onClick={onClose}
                        className="px-3.5 py-2 bg-[#245A45] text-white text-xs font-semibold rounded-md"
                      >
                        {mode === 'rfq' ? 'Open Quotes Comparison' : 'View in Dashboard'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSuccessMsg(null)}
                        className="px-3.5 py-2 bg-[#F2F4F1] text-xs font-semibold rounded-md"
                      >
                        Send Another
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                    {error && (
                      <div className="bg-red-50 border border-red-200 text-red-900 rounded-md p-2.5 text-xs flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="sp-date" className="block text-xs font-semibold mb-1">
                          Target Stage Date *
                        </label>
                        <input
                          id="sp-date"
                          type="date"
                          required
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D7DDD5] rounded-md"
                        />
                      </div>
                      <div>
                        <label htmlFor="sp-contact" className="block text-xs font-semibold mb-1">
                          Preferred Channel
                        </label>
                        <select
                          id="sp-contact"
                          value={contactPreference}
                          onChange={(e) =>
                            setContactPreference(
                              e.target.value as 'Platform Inbox' | 'Phone Call' | 'WhatsApp Handoff',
                            )
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-[#D7DDD5] rounded-md"
                        >
                          <option value="Platform Inbox">Platform Inbox</option>
                          <option value="Phone Call">Phone Call</option>
                          <option value="WhatsApp Handoff">WhatsApp Handoff</option>
                        </select>
                      </div>
                    </div>

                    {mode === 'rfq' && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="sp-qty" className="block text-xs font-semibold mb-1">
                            Estimated Units / Days
                          </label>
                          <input
                            id="sp-qty"
                            type="number"
                            min={1}
                            value={quantity}
                            onChange={(e) => setQuantity(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D7DDD5] rounded-md"
                          />
                        </div>
                        <div>
                          <label htmlFor="sp-unit" className="block text-xs font-semibold mb-1">
                            Unit
                          </label>
                          <input
                            id="sp-unit"
                            value={unit}
                            onChange={(e) => setUnit(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-[#D7DDD5] rounded-md"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="sp-scope" className="block text-xs font-semibold mb-1">
                        Stage Scope & Site Brief *
                      </label>
                      <textarea
                        id="sp-scope"
                        rows={3}
                        required
                        value={scopeDescription}
                        onChange={(e) => setScopeDescription(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-[#D7DDD5] rounded-md"
                      />
                    </div>

                    <label className="flex items-start gap-2 text-xs text-[#202B28]/85 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="w-4 h-4 mt-0.5 accent-[#245A45] shrink-0"
                      />
                      <span>
                        I consent to sharing this stage brief only with the selected specialist / matched providers.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs font-semibold rounded-md transition-colors ${
                        mode === 'rfq'
                          ? 'bg-[#E97936] hover:bg-[#D46726]'
                          : 'bg-[#245A45] hover:bg-[#1C4736]'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {submitting
                        ? 'Submitting...'
                        : mode === 'inquiry'
                        ? `Send Direct Service Inquiry to ${selectedPro.fullName}`
                        : `Submit ${stage} Request for Quote`}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <p className="text-xs text-[#202B28]/70">Select a professional to initiate a connection.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
