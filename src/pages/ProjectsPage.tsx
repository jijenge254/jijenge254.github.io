import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, FileText, FolderKanban, HardHat, Lock, MapPin, Plus, Users } from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  KENYAN_COUNTIES,
  PROJECT_STAGES,
  type LiveProjectBudgetBreakdown,
  type ProjectRecord,
  type ProjectStageName,
} from '../shared/types';
import { useRecommendedProfessionals } from '../hooks/useRecommendedProfessionals';
import { SafeImage } from '../components/common/SafeImage';
import { ProjectBudgetTracker } from '../components/projects/ProjectBudgetTracker';
import { RecommendedProfessionalsModal } from '../components/projects/RecommendedProfessionalsModal';

const PROJECT_TYPES: ProjectRecord['projectType'][] = [
  'Residential house',
  'Apartment development',
  'Commercial building',
  'Renovation',
  'Roofing project',
  'Interior finishing',
];

export function ProjectsPage() {
  const { user, quickSignInDemo } = useAuth();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(searchParams.get('new') === '1');
  const [loading, setLoading] = useState(false);

  const [liveBudget, setLiveBudget] = useState<LiveProjectBudgetBreakdown | null>(null);
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [prosModalOpen, setProsModalOpen] = useState(false);
  const [selectedProIdForModal, setSelectedProIdForModal] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [projectType, setProjectType] = useState<ProjectRecord['projectType']>('Residential house');
  const [county, setCounty] = useState<string>('Kiambu');
  const [town, setTown] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedBudgetKes, setEstimatedBudgetKes] = useState(4500000);
  const [expectedStartDate, setExpectedStartDate] = useState('2026-12-10');
  const [currentStage, setCurrentStage] = useState<ProjectStageName>('Planning');
  const [formError, setFormError] = useState<string | null>(null);

  const loadProjects = useCallback(() => {
    if (!user) return;
    setLoading(true);
    apiClient.projects
      .list()
      .then((res) => {
        setProjects(res.data);
        if (res.data.length > 0 && !selectedId) {
          setSelectedId(res.data[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [user, selectedId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowWizard(true);
    }
  }, [searchParams]);

  const activeProject = projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  const fetchLiveBudget = useCallback(
    (projectId: string) => {
      setBudgetLoading(true);
      apiClient.projects
        .getBudget(projectId)
        .then((res) => setLiveBudget(res.data))
        .finally(() => setBudgetLoading(false));
    },
    [],
  );

  useEffect(() => {
    if (user && activeProject?.id) {
      fetchLiveBudget(activeProject.id);
    } else {
      setLiveBudget(null);
    }
  }, [user, activeProject?.id, fetchLiveBudget]);

  const {
    recommendations: stageRecommendations,
    primaryTrades,
    loading: recommendationsLoading,
    refresh: refreshRecommendations,
  } = useRecommendedProfessionals({
    projectId: activeProject?.id,
    stage: activeProject?.currentStage,
    county: activeProject?.county,
    enabled: Boolean(user && activeProject),
  });

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!user) {
      await quickSignInDemo('buyer@demo.jijenge.co.ke');
    }
    try {
      const res = await apiClient.projects.create({
        name,
        projectType,
        county,
        town,
        description,
        estimatedBudgetKes: Number(estimatedBudgetKes),
        expectedStartDate,
        currentStage,
      });
      setProjects((prev) => [res.data, ...prev]);
      setSelectedId(res.data.id);
      setShowWizard(false);
      setName('');
      setTown('');
      setDescription('');
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Please complete all project fields.');
    }
  };

  const handleStageChange = async (stage: ProjectStageName) => {
    if (!activeProject) return;
    const res = await apiClient.projects.updateStage(activeProject.id, stage);
    setProjects((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6E0]">
        <div>
          <p className="text-xs font-semibold text-[#245A45] mb-1">
            Project Organisation Concept · Demonstration Workspace
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
            Construction Project Dashboard
          </h1>
          <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
            Organise stages, indicative material lists, quote requests, and demonstration expenditure tracking in one workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowWizard((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-sm font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {showWizard ? 'Close Project Wizard' : 'Start a Project'}
        </button>
      </div>

      {/* Create Project Wizard */}
      {showWizard && (
        <form onSubmit={handleCreateProject} className="bg-white border border-[#245A45] rounded-md p-6 sm:p-8 space-y-5" noValidate>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-[#202B28]">Start a Construction Project</h2>
              <p className="text-xs text-[#202B28]/70 mt-0.5">
                Stages are adaptable—you can jump directly to Roofing or Interior finishing for targeted builds.
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
                className="px-3 py-1.5 bg-[#245A45] text-white text-xs font-semibold rounded-md"
              >
                Use Demo Buyer
              </button>
            )}
          </div>

          {formError && (
            <div className="text-xs text-red-800 bg-red-50 border border-red-200 p-3 rounded-md">{formError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="proj-name" className="block text-xs font-semibold mb-1">Project Name *</label>
              <input
                id="proj-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Syokimau 3-Bedroom Bungalow"
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="proj-type" className="block text-xs font-semibold mb-1">Project Type</label>
              <select
                id="proj-type"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as ProjectRecord['projectType'])}
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                {PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-county" className="block text-xs font-semibold mb-1">County</label>
              <select
                id="proj-county"
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                {KENYAN_COUNTIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="proj-town" className="block text-xs font-semibold mb-1">Town / Estate *</label>
              <input
                id="proj-town"
                required
                value={town}
                onChange={(e) => setTown(e.target.value)}
                placeholder="e.g. Syokimau, Ruiru"
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="proj-budget" className="block text-xs font-semibold mb-1">
                Estimated Budget (KES, Demo) *
              </label>
              <input
                id="proj-budget"
                type="number"
                min={10000}
                required
                value={estimatedBudgetKes}
                onChange={(e) => setEstimatedBudgetKes(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#D7DDD5] rounded-md"
              />
            </div>

            <div>
              <label htmlFor="proj-start" className="block text-xs font-semibold mb-1">Expected Start Date</label>
              <input
                id="proj-start"
                type="date"
                value={expectedStartDate}
                onChange={(e) => setExpectedStartDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="proj-stage" className="block text-xs font-semibold mb-1">Current Stage</label>
              <select
                id="proj-stage"
                value={currentStage}
                onChange={(e) => setCurrentStage(e.target.value as ProjectStageName)}
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                {PROJECT_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="proj-desc" className="block text-xs font-semibold mb-1">Project Description *</label>
              <textarea
                id="proj-desc"
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline build scope, floor count, or key procurement goals..."
                className="w-full px-3.5 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
          </div>

          <button type="submit" className="px-6 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md">
            Create Project Workspace
          </button>
        </form>
      )}

      {/* Unauthenticated Gate */}
      {!user ? (
        <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-8 text-center max-w-2xl mx-auto space-y-4">
          <Lock className="w-8 h-8 text-[#245A45] mx-auto" />
          <h2 className="font-display font-bold text-xl text-[#202B28]">Sign in to manage projects</h2>
          <p className="text-sm text-[#202B28]/75">
            Preview the interactive Ruaka 4-Bedroom Family Home demo project or create your own project workspace.
          </p>
          <button
            type="button"
            onClick={() => quickSignInDemo('buyer@demo.jijenge.co.ke')}
            className="px-5 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md"
          >
            Open Demo Buyer Projects
          </button>
        </div>
      ) : loading ? (
        <div className="h-80 bg-[#F2F4F1] rounded-md animate-pulse" />
      ) : activeProject ? (
        <div className="space-y-6">
          {/* Project Switcher */}
          {projects.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap ${
                    activeProject.id === p.id
                      ? 'bg-[#245A45] text-white'
                      : 'bg-[#F2F4F1] text-[#202B28] hover:bg-[#E7EBE5]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          {/* Overview Banner */}
          <div className="bg-white border border-[#E2E6E0] rounded-md p-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#245A45] font-semibold">
                  {activeProject.projectType} · {activeProject.town}, {activeProject.county} · Demo Figures
                </div>
                <h2 className="font-display font-bold text-2xl text-[#202B28] mt-1">{activeProject.name}</h2>
                <p className="text-sm text-[#202B28]/75 mt-2 max-w-2xl">{activeProject.description}</p>
              </div>
              <div className="text-xs text-[#202B28]/70 font-mono tabular-nums shrink-0">
                Start Date: {activeProject.expectedStartDate}
              </div>
            </div>

            {/* Adaptable 8-Stage Journey */}
            <div className="mt-6 pt-6 border-t border-[#F2F4F1]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#202B28]/65">
                  Adaptable Project Stages (Click any stage to update)
                </span>
                <span className="text-xs font-semibold text-[#245A45]">Current: {activeProject.currentStage}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {PROJECT_STAGES.map((stage, idx) => {
                  const currentIndex = PROJECT_STAGES.indexOf(activeProject.currentStage);
                  const isCurrent = stage === activeProject.currentStage;
                  const isDone = idx < currentIndex;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => handleStageChange(stage)}
                      className={`p-2.5 rounded-md border text-left transition-colors ${
                        isCurrent
                          ? 'bg-[#245A45] text-white border-[#245A45]'
                          : isDone
                          ? 'bg-[#F2F4F1] text-[#245A45] border-[#245A45]/30'
                          : 'bg-white text-[#202B28]/75 border-[#E2E6E0] hover:border-[#245A45]/40'
                      }`}
                    >
                      <div className="font-mono text-[10px] opacity-75">0{idx + 1}</div>
                      <div className="text-xs font-semibold mt-0.5 leading-tight">{stage}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Dynamic Budget Tracking Component */}
          <ProjectBudgetTracker
            project={activeProject}
            budget={liveBudget}
            loading={budgetLoading}
            onMilestoneRecorded={(nextBudget, updatedProj) => {
              setLiveBudget(nextBudget);
              setProjects((prev) => prev.map((p) => (p.id === updatedProj.id ? updatedProj : p)));
            }}
          />

          {/* Stage-Matched Professionals Auto-Suggestion Panel */}
          <section className="bg-white border border-[#E2E6E0] rounded-md p-6 space-y-4" aria-label="Stage-matched professionals">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#245A45]">
                  <HardHat className="w-4 h-4" />
                  <span>
                    Stage Specialist Match · {activeProject.currentStage} ({primaryTrades.join(' · ') || 'General Construction'})
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-[#202B28] mt-0.5">
                  Recommended Professionals for {activeProject.currentStage}
                </h3>
                <p className="text-xs text-[#202B28]/70">
                  Automatically matched by stage requirements and {activeProject.county} site coverage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedProIdForModal(null);
                  setProsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#E97936] hover:bg-[#D46726] text-white text-xs font-semibold rounded-md whitespace-nowrap self-start sm:self-auto"
              >
                <Users className="w-4 h-4" />
                View Stage Specialists & Send Inquiry / RFQ
              </button>
            </div>

            {recommendationsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 bg-[#F2F4F1] rounded-md animate-pulse" />
                ))}
              </div>
            ) : stageRecommendations.length === 0 ? (
              <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-md p-4 text-xs text-[#202B28]/75">
                No direct specialist matches found for {activeProject.currentStage}. Explore the{' '}
                <Link to="/professionals" className="font-semibold text-[#245A45] underline">
                  full Professionals Directory
                </Link>.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {stageRecommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.professional.id}
                    className="border border-[#E2E6E0] rounded-md p-4 bg-[#F2F4F1]/60 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-md overflow-hidden shrink-0 bg-white border border-[#E2E6E0]">
                        <SafeImage
                          src={rec.professional.imageUrl}
                          alt={rec.professional.fullName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#245A45]">
                          {rec.professional.trade} · {rec.matchPriority}
                        </div>
                        <div className="font-display font-bold text-sm text-[#202B28] truncate">
                          {rec.professional.fullName}
                        </div>
                        <div className="text-xs text-[#202B28]/70 mt-0.5 line-clamp-2">
                          {rec.matchReason}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-[#202B28]/60 mt-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{rec.professional.county} · {rec.professional.yearsExperience} yrs</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProIdForModal(rec.professional.id);
                        setProsModalOpen(true);
                      }}
                      className="w-full px-3 py-2 bg-white hover:bg-[#245A45] text-[#202B28] hover:text-white border border-[#D7DDD5] hover:border-[#245A45] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                    >
                      Connect or Request Quote
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Details Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Material Requirements */}
            <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-[#202B28]">Material Requirements</h3>
                <Link to="/request-quote" className="text-xs font-semibold text-[#245A45] hover:underline">
                  + Request Quote
                </Link>
              </div>
              <ul className="divide-y divide-[#F2F4F1] text-sm">
                {activeProject.materialRequirements.map((req, i) => (
                  <li key={i} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-[#202B28]">{req.item}</div>
                      <div className="text-xs font-mono text-[#202B28]/65 tabular-nums">{req.quantity}</div>
                    </div>
                    <span className="text-xs font-semibold text-[#245A45]">{req.status}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Documents & Important Dates */}
            <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-5">
              <div>
                <h3 className="font-display font-bold text-base text-[#202B28] mb-3">Project Documents (Demo)</h3>
                {activeProject.documents.length === 0 ? (
                  <p className="text-xs text-[#202B28]/65">No drawings or BOQ files attached yet.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {activeProject.documents.map((doc) => (
                      <li key={doc.name} className="flex items-center justify-between p-2.5 bg-[#F2F4F1] rounded-sm">
                        <span className="inline-flex items-center gap-2 font-medium text-[#202B28] truncate">
                          <FileText className="w-3.5 h-3.5 text-[#245A45] shrink-0" />
                          <span className="truncate">{doc.name}</span>
                        </span>
                        <span className="font-mono text-[#202B28]/60 shrink-0 ml-2">{doc.addedAt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-4 border-t border-[#F2F4F1]">
                <h3 className="font-display font-bold text-base text-[#202B28] mb-3">Important Dates</h3>
                <ul className="space-y-2 text-xs">
                  {activeProject.importantDates.map((d) => (
                    <li key={d.label} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#202B28]/80">
                        <Calendar className="w-3.5 h-3.5 text-[#E97936]" />
                        {d.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#202B28]">{d.date}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Activity & Connected Actions */}
            <div className="bg-white border border-[#E2E6E0] rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-[#202B28]">Project Activity</h3>
                <FolderKanban className="w-4 h-4 text-[#245A45]" />
              </div>
              <ul className="space-y-3 text-xs">
                {activeProject.activityLog.map((act, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#245A45] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[#202B28]">{act.summary}</div>
                      <div className="font-mono text-[11px] text-[#202B28]/55">{act.timestamp}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="pt-3 border-t border-[#F2F4F1] flex flex-wrap gap-2">
                <Link to="/quotes" className="px-3 py-2 bg-[#F2F4F1] hover:bg-[#E7EBE5] text-xs font-semibold rounded-md">
                  Compare Quotes
                </Link>
                <Link to="/professionals" className="px-3 py-2 bg-[#F2F4F1] hover:bg-[#E7EBE5] text-xs font-semibold rounded-md">
                  Find Professionals
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {prosModalOpen && activeProject && (
        <RecommendedProfessionalsModal
          project={activeProject}
          stage={activeProject.currentStage}
          recommendations={stageRecommendations}
          initialSelectedProId={selectedProIdForModal}
          onClose={() => setProsModalOpen(false)}
          onActionCompleted={() => {
            refreshRecommendations();
            loadProjects();
            fetchLiveBudget(activeProject.id);
          }}
        />
      )}
    </div>
  );
}
