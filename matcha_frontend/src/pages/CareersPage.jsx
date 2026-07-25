import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Briefcase, MapPin, Clock, ChevronDown, ChevronUp, FileText, ChevronRight, Edit2, X } from 'lucide-react';
import { useUser, useClerk, useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { TopNav } from '../components/TopNav';
import { Footer } from '../components/Footer';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { TextInput } from '../components/ui/TextInput';

/* ------------------------------------------------------------------ */
/*  useInView — lightweight intersection observer for scroll reveals  */
/* ------------------------------------------------------------------ */
function useInView(options = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.12, ...options }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, inView];
}

/* ------------------------------------------------------------------ */
/*  Animated Job Card Wrapper                                         */
/* ------------------------------------------------------------------ */
function AnimatedJobCard({ children, delay = 0 }) {
  const [ref, inView] = useInView();
  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out fill-mode-both ${
        inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
      }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export default function CareersPage() {
  const [availableJobs, setAvailableJobs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [editingJob, setEditingJob] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editRawText, setEditRawText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { isSignedIn, user } = useUser();
  const { openSignIn } = useClerk();
  const { getToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/api/get-jds/`);
        setAvailableJobs(response.data);
      } catch (err) {
        console.error("Failed to fetch jobs:", err);
      }
    };
    fetchJobs();
  }, []);

  const toggleJobExpand = (jobId, e) => {
    e.stopPropagation();
    setExpandedJobId(expandedJobId === jobId ? null : jobId);
  };

  const handleDelete = async (jobId, e) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this Job Description and all its candidates?")) {
      try {
        const token = await getToken();
        await axios.delete(`${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/api/delete-jd/${jobId}/`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAvailableJobs(prev => prev.filter(j => j.id !== jobId));
      } catch (err) {
        console.error("Failed to delete job:", err);
        alert("Failed to delete the job description.");
      }
    }
  };

  const handleEditClick = (job, e) => {
    e.stopPropagation();
    setEditingJob(job);
    setEditTitle(job.title);
    setEditRawText(job.raw_text || '');
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const token = await getToken();
      await axios.put(`http://127.0.0.1:8000/api/edit-jd/${editingJob.id}/`,
        { title: editTitle, raw_text: editRawText },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setAvailableJobs(prev => prev.map(j =>
        j.id === editingJob.id ? { ...j, title: editTitle, raw_text: editRawText } : j
      ));
      setEditingJob(null);
    } catch (err) {
      console.error("Failed to edit job:", err);
      alert("Failed to edit job description. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleApply = (jobId) => {
    localStorage.setItem('intended_job_id', jobId);

    if (isSignedIn) {
      navigate('/candidate');
    } else {
      openSignIn({ afterSignInUrl: '/candidate', afterSignUpUrl: '/candidate' });
    }
  };

  const filteredJobs = availableJobs.filter(job => 
    job.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (job.raw_text && job.raw_text.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* HEADER */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 h-16 flex items-center justify-between px-8 sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => navigate('/')}>
          <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
            <div className="w-8 h-8 brand-gradient-bg rounded-lg flex items-center justify-center text-white shadow-soft">🍵</div>
            <span className="text-slate-900">matcha.ai</span>
            <span className="text-slate-300 font-normal mx-1">|</span>
            <span className="text-slate-500 font-bold">Careers</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {!isSignedIn && (
            <button
              onClick={() => openSignIn({ afterSignInUrl: '/candidate' })}
              className="btn-dark btn-sm rounded-full"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* HERO SECTION */}
      <div className="bg-slate-900 text-white py-20 px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-green-500/15 via-transparent to-teal-500/10 pointer-events-none"></div>
        <div className="absolute inset-0 bg-grid-slate pointer-events-none opacity-40"></div>
        <p className="label-eyebrow text-green-400 mb-4 relative">Join the Team</p>
        <h2 className="text-5xl font-extrabold mb-6 tracking-tight relative">Open Positions</h2>
        <p className="text-slate-300 max-w-2xl mx-auto text-xl leading-relaxed relative">
          Join our mission to revolutionize hiring with AI. Explore open roles below.
        </p>
      </div>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex flex-col gap-5">
          {availableJobs.length === 0 ? (
            <div className="p-12 text-center text-slate-500 card flex flex-col items-center">
              <Briefcase size={48} className="text-slate-300 mb-4" />
              <p className="text-lg">No open positions available at the moment.</p>
            </div>
          ) : (
            filteredJobs.map((job, index) => {
              const isExpanded = expandedJobId === job.id;
              const visualId = availableJobs.length - index; // Re-sequences perfectly based on array length

              return (
                <div key={job.id} className="bg-white rounded-2xl border border-slate-200 hover:border-green-300 hover:shadow-soft-lg shadow-soft transition-all duration-200 overflow-hidden group">
                  <div className="p-6 cursor-pointer" onClick={(e) => toggleJobExpand(job.id, e)}>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="text-xl font-extrabold text-slate-900 group-hover:text-green-700 transition-colors flex items-center gap-2">
                        <span className="text-sm bg-slate-100 text-slate-500 px-2.5 py-1 rounded-md border border-slate-200 font-bold">Pipeline #{visualId}</span>
                        {job.title}
                      </h4>
                      <div className="flex items-center gap-2">
                        {user?.publicMetadata?.role === 'hr' && (
                          <>
                            <button
                              onClick={(e) => handleEditClick(job, e)}
                              className="text-[13px] font-medium text-muted hover:text-ink transition-colors flex items-center gap-1 bg-canvas-soft px-3 py-1 rounded-pill"
                            >
                              <Edit2 size={14} /> Edit
                            </button>
                            <button
                              onClick={(e) => handleDelete(job.id, e)}
                              className="text-[13px] font-medium text-red-600 hover:text-red-700 transition-colors bg-red-50 px-3 py-1 rounded-pill"
                            >
                              Delete
                            </button>
                          </>
                        )}
                        <button
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                          aria-label={isExpanded ? "Collapse details" : "Expand details"}
                        >
                          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-sm font-bold">
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-600 px-3 py-1.5 rounded-lg border border-slate-200">
                        <MapPin size={16} className="text-slate-400"/> Remote / Hybrid
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock size={16} className="text-muted-soft"/> Full-time
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50 p-6 animate-slide-down">
                      <h5 className="font-bold text-slate-800 flex items-center gap-2 mb-3">
                        <FileText size={18} className="text-green-600" />
                        About the Role
                      </h5>
                      <div className="prose-jd">
                        {job.raw_text ? (
                          <p>{job.raw_text}</p>
                        ) : (
                          <p className="text-muted-soft italic text-[15px]">Job description details are currently unavailable.</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleApply(job.id)}
                        className="btn-primary btn-md w-full mt-6"
                      >
                        Apply for this Role
                      </Button>
                    </div>
                  )}
                  </Card>
                </AnimatedJobCard>
              );
            })
          )}
        </div>
      </main>

      <Footer />

      {/* Edit JD Modal */}
      {editingJob && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-jd-title">
          <div className="modal-panel max-w-2xl p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 id="edit-jd-title" className="text-xl font-extrabold text-slate-900">Edit Job Description</h2>
              <button onClick={() => setEditingJob(null)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="flex flex-col gap-4">
              <div>
                <label htmlFor="edit-jd-title-input" className="field-label">Job Title</label>
                <input
                  id="edit-jd-title-input"
                  required
                  className="input-field"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="edit-jd-text" className="field-label">Raw Job Description Text</label>
                <textarea
                  id="edit-jd-text"
                  required
                  className="input-field h-64 resize-none text-sm leading-relaxed"
                  value={editRawText}
                  onChange={(e) => setEditRawText(e.target.value)}
                />
                <p className="text-[13px] text-muted mt-2">
                  Saving this will automatically re-train the AI agent with the new description. Existing evaluations will not be re-scored.
                </p>
              </div>

              <div className="flex gap-4 w-full mt-4">
                <button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingJob(null)}
                  className="btn-secondary btn-md flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-primary btn-md flex-1"
                >
                  {isSaving ? (
                    <><span className="animate-spin rounded-full h-4 w-4 border-2 border-white/40 border-t-white"></span> Updating AI Agent...</>
                  ) : "Save & Sync with AI"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
      </div>
    </div>
  );
}
