import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, MapPin, Shield } from 'lucide-react';
import { apiClient, ApiClientError } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { KENYAN_COUNTIES, type ConstructionJob } from '../shared/types';

const JOB_CATEGORIES = [
  'All',
  'Masonry',
  'Plumbing',
  'Electrical Installation',
  'Carpentry',
  'Painting',
  'Welding',
  'Site Supervision',
  'Construction Management',
  'Engineering',
  'General Construction Labour',
];

export function JobsPage() {
  const { user, quickSignInDemo, savedJobIds, toggleSavedJob } = useAuth();
  const [jobs, setJobs] = useState<ConstructionJob[]>([]);
  const [category, setCategory] = useState('All');
  const [county, setCounty] = useState('All Counties');
  const [applyingJob, setApplyingJob] = useState<ConstructionJob | null>(null);
  const [phone, setPhone] = useState('+254 712 000 000');
  const [expSummary, setExpSummary] = useState('');
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [showPostForm, setShowPostForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Masonry');
  const [newCounty, setNewCounty] = useState<string>('Nairobi');
  const [newWorkers, setNewWorkers] = useState(2);
  const [newDuration, setNewDuration] = useState('2 months');
  const [newComp, setNewComp] = useState('Negotiable');
  const [newSkills, setNewSkills] = useState('Stone walling, Blueprint reading');
  const [newDesc, setNewDesc] = useState('');
  const [postError, setPostError] = useState<string | null>(null);

  const loadJobs = () => {
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (county !== 'All Counties') params.set('county', county);
    apiClient.getJobs(params).then((res) => setJobs(res.data));
  };

  useEffect(() => {
    loadJobs();
  }, [category, county]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob) return;
    setApplyError(null);
    if (!user) await quickSignInDemo('pro@demo.jijenge.co.ke');
    try {
      await apiClient.applyForJob(applyingJob.id, { phone, experienceSummary: expSummary });
      setApplyFeedback(`Demo application recorded for ${applyingJob.title}.`);
      setExpSummary('');
    } catch (err) {
      setApplyError(err instanceof ApiClientError ? err.message : 'Please complete your experience summary.');
    }
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError(null);
    if (!user) await quickSignInDemo('supplier@demo.jijenge.co.ke');
    try {
      await apiClient.createJob({
        title: newTitle,
        category: newCategory,
        county: newCounty,
        employmentType: 'Contract',
        workersNeeded: Number(newWorkers),
        contractDuration: newDuration,
        compensationLabel: newComp,
        requiredSkills: newSkills.split(',').map((s) => s.trim()).filter(Boolean),
        deadline: '2026-12-20',
        description: newDesc,
      });
      setShowPostForm(false);
      setNewTitle('');
      setNewDesc('');
      loadJobs();
    } catch (err) {
      setPostError(err instanceof ApiClientError ? err.message : 'Unable to post job preview.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6E0]">
        <div>
          <p className="text-xs font-semibold text-[#245A45] mb-1">
            Construction Jobs Preview · Free Discovery
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#202B28]">
            Skilled Labour & Site Opportunities
          </h1>
          <p className="text-sm text-[#202B28]/70 mt-1 max-w-2xl">
            Simulated construction vacancies for prototype testing. Browsing and applying is completely free for workers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPostForm((v) => !v)}
          className="px-4 py-2.5 bg-[#245A45] hover:bg-[#1C4736] text-white text-sm font-semibold rounded-md whitespace-nowrap self-start md:self-auto"
        >
          {showPostForm ? 'Close Job Form' : 'Post a Job Opportunity (Demo)'}
        </button>
      </div>

      {/* Blueprint Governance Notice */}
      <div className="bg-[#F2F4F1] border border-[#D7DDD5] rounded-md p-4 flex items-start gap-3 text-xs text-[#202B28]/80">
        <Shield className="w-4 h-4 text-[#245A45] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#202B28]">Access & Regulatory Boundary:</strong> Workers are never charged to browse or apply for opportunities on Jijenge. Paid recruitment or placement charges remain gated pending formal Kenyan employment-agency legal review (Labour Institutions Act Cap. 234).
        </div>
      </div>

      {showPostForm && (
        <form onSubmit={handlePostJob} className="bg-white border border-[#245A45] rounded-md p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#202B28]">Post Job Opportunity (Prototype Simulation)</h2>
          {postError && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{postError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="job-title" className="block text-xs font-semibold mb-1">Job Title *</label>
              <input
                id="job-title"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Steel Fixer — Commercial Slab"
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="job-cat" className="block text-xs font-semibold mb-1">Trade Category</label>
              <select
                id="job-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                {JOB_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-county" className="block text-xs font-semibold mb-1">County</label>
              <select
                id="job-county"
                value={newCounty}
                onChange={(e) => setNewCounty(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md bg-white"
              >
                {KENYAN_COUNTIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-workers" className="block text-xs font-semibold mb-1">Workers Needed</label>
              <input
                id="job-workers"
                type="number"
                min={1}
                value={newWorkers}
                onChange={(e) => setNewWorkers(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="job-comp" className="block text-xs font-semibold mb-1">Compensation</label>
              <input
                id="job-comp"
                value={newComp}
                onChange={(e) => setNewComp(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="job-dur" className="block text-xs font-semibold mb-1">Duration</label>
              <input
                id="job-dur"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="job-skills" className="block text-xs font-semibold mb-1">Required Skills (comma-separated)</label>
              <input
                id="job-skills"
                value={newSkills}
                onChange={(e) => setNewSkills(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="job-desc" className="block text-xs font-semibold mb-1">Job Description *</label>
              <textarea
                id="job-desc"
                rows={2}
                required
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
              />
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 bg-[#E97936] text-white text-sm font-semibold rounded-md">
            Publish Demo Job Notice
          </button>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {JOB_CATEGORIES.slice(0, 7).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                category === cat ? 'bg-[#245A45] text-white' : 'bg-[#F2F4F1] text-[#202B28]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <select
          value={county}
          onChange={(e) => setCounty(e.target.value)}
          aria-label="Filter jobs by county"
          className="px-3 py-2 text-xs font-medium border border-[#D7DDD5] rounded-md bg-white shrink-0"
        >
          <option value="All Counties">All Counties</option>
          {KENYAN_COUNTIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Job Listings */}
      <div className="space-y-4">
        {jobs.map((job) => {
          const isSaved = savedJobIds.includes(job.id);
          return (
            <article key={job.id} className="bg-white border border-[#E2E6E0] rounded-md p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs text-[#202B28]/60 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#245A45]">{job.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{job.employmentType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{job.workersNeeded} needed</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Deadline: {job.deadline}</span>
                  </div>
                  <h2 className="font-display font-bold text-lg text-[#202B28]">{job.title}</h2>
                  <div className="text-xs text-[#202B28]/75 flex items-center gap-3">
                    <span className="font-medium">{job.employerName}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#245A45]" />
                      {job.county}
                    </span>
                  </div>
                  <p className="text-sm text-[#202B28]/80 max-w-3xl pt-1">{job.description}</p>
                  <div className="text-xs text-[#202B28]/70 pt-1">
                    <strong>Skills:</strong> {job.requiredSkills.join(' · ')} <span className="mx-2">|</span>{' '}
                    <strong>Rate:</strong> <span className="font-mono tabular-nums">{job.compensationLabel}</span>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setApplyingJob(job);
                      setApplyFeedback(null);
                      setApplyError(null);
                    }}
                    className="px-4 py-2 bg-[#E97936] hover:bg-[#D46726] text-white text-xs font-semibold rounded-md whitespace-nowrap"
                  >
                    Apply (Free Preview)
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSavedJob(job.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#202B28] border border-[#D7DDD5] rounded-md hover:bg-[#F2F4F1]"
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#245A45] text-[#245A45]' : ''}`} />
                    {isSaved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Application Modal */}
      {applyingJob && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D7DDD5] rounded-md max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h2 className="font-display font-bold text-lg text-[#202B28]">Apply · {applyingJob.title}</h2>
              <button type="button" onClick={() => setApplyingJob(null)} className="text-xs font-semibold text-[#202B28]/60">
                Close
              </button>
            </div>
            {applyFeedback ? (
              <div className="bg-[#F2F4F1] border border-[#245A45]/30 p-4 rounded-md text-sm text-[#245A45] flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{applyFeedback}</span>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-3" noValidate>
                {applyError && <div className="text-xs text-red-800 bg-red-50 p-2.5 rounded-md">{applyError}</div>}
                <div>
                  <label htmlFor="app-phone" className="block text-xs font-semibold mb-1">Contact Phone *</label>
                  <input
                    id="app-phone"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="app-exp" className="block text-xs font-semibold mb-1">Relevant Site Experience *</label>
                  <textarea
                    id="app-exp"
                    rows={3}
                    required
                    value={expSummary}
                    onChange={(e) => setExpSummary(e.target.value)}
                    placeholder="Briefly describe your recent projects, tools, or certifications..."
                    className="w-full px-3 py-2 text-sm border border-[#D7DDD5] rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 bg-[#245A45] text-white text-sm font-semibold rounded-md"
                >
                  Submit Demo Application
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
