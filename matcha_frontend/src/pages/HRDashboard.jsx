import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage, useApi } from '../api';
import Marked from '../components/Marked';
import SkillList from '../components/SkillList';
import UploadJDModal from '../components/UploadJDModal';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/Modal';
import { ErrorNote, Loading, Stage } from '../components/ui/Status';
import { revealTop } from '../reveal';

const selectStyle = 'mt-1.5 block w-full rounded-md border border-[#8b978f] bg-paper px-3 py-2.5 font-normal';
const unscored = ['Applied', 'Evaluating', 'Evaluation Failed'];
const filters = [
  ['', 'Every stage'], ['Shortlisted', 'Shortlisted'], ['Interview', 'Interview'], ['Rejected', 'Not selected'],
  ['Evaluating', 'Scoring'], ['Evaluation Failed', 'Scoring failed'],
];

export default function HRDashboard() {
  const { data: candidates, error, reload, setData } = useApi('/get-candidates/');
  const [selectedId, setSelectedId] = useState(null);
  const [stage, setStage] = useState('');
  const [jobId, setJobId] = useState('');
  const [posting, setPosting] = useState(false);

  const scoring = candidates?.some((c) => c.status === 'Evaluating');
  const interviewing = candidates?.some((c) => c.interview?.status === 'In_Progress');
  useEffect(() => {
    if (!scoring && !interviewing) return;
    const timer = setInterval(reload, scoring ? 5000 : 30000);
    return () => clearInterval(timer);
  }, [scoring, interviewing, reload]);

  const all = candidates || [];
  const jobs = [...new Map(all.map((c) => [c.jd_id, c.role]))];
  const shown = all.filter((c) => (!stage || c.status === stage) && (!jobId || c.jd_id === Number(jobId)));
  const selected = all.find((c) => c.id === selectedId);
  const update = (id, changes) => setData((old) => old.map((c) => (c.id === id ? { ...c, ...changes } : c)));

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
      <div className={`flex-wrap items-end justify-between gap-4 ${selected ? 'hidden lg:flex' : 'flex'}`}>
        <h1 className="text-4xl leading-tight sm:text-5xl">Candidates</h1>
        <Button onClick={() => setPosting(true)}>Post a job</Button>
      </div>

      {error && <ErrorNote className="mt-8" onRetry={reload}>{error}</ErrorNote>}
      {!candidates && !error && <Loading label="Loading candidates" />}
      {candidates?.length === 0 && <p className="mt-8 text-lg text-muted">Nobody has applied yet. Post a job, and applications show up here with their score.</p>}

      {all.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
          <div className={selected ? 'hidden lg:block' : ''}>
            <div className="grid grid-cols-2 gap-4">
              <label className="font-semibold">Job
                <select value={jobId} onChange={(e) => setJobId(e.target.value)} className={selectStyle}>
                  <option value="">Every job</option>
                  {jobs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                </select>
              </label>
              <label className="font-semibold">Stage
                <select value={stage} onChange={(e) => setStage(e.target.value)} className={selectStyle}>
                  {filters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <ul className="mt-5 border-b border-line">
              {shown.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    aria-current={c === selected ? 'true' : undefined}
                    className={`flex w-full items-start justify-between gap-4 border-t border-line py-3.5 text-left ${c === selected ? 'bg-foam px-4 shadow-[inset_4px_0_0_var(--color-leaf)]' : 'hover:bg-foam hover:px-4'}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-lg font-semibold leading-snug">{c.name}</span>
                      <span className="block truncate text-sm text-muted">{c.role}</span>
                      <Stage status={c.status} />
                    </span>
                    {c.score !== null && <span className="text-2xl font-semibold tabular-nums">{c.score}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="mt-4 text-muted">No candidates match these filters.</p>}
          </div>
          {selected ? (
            <Candidate
              key={selected.id}
              candidate={selected}
              onBack={() => setSelectedId(null)}
              onUpdate={(changes) => update(selected.id, changes)}
              onDeleted={() => setData((old) => old.filter((c) => c.id !== selected.id))}
            />
          ) : (
            <p className="hidden pt-9 text-lg text-muted lg:block">Pick a candidate to see their resume next to the score.</p>
          )}
        </div>
      )}
      {posting && <UploadJDModal onClose={() => setPosting(false)} onSaved={reload} />}
    </main>
  );
}

function Section({ title, children }) {
  return <section className="mt-8"><h3 className="mb-2 text-xl">{title}</h3>{children}</section>;
}

function Candidate({ candidate, onBack, onUpdate, onDeleted }) {
  const { data: resume, error } = useApi(`/candidate-resume/${candidate.id}/`);
  const [busy, setBusy] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { interview } = candidate;
  const scored = !unscored.includes(candidate.status);

  const run = async (name, action) => {
    setBusy(name);
    try {
      await action();
    } catch (err) {
      toast.error(errorMessage(err));
    }
    setBusy(null);
  };
  const move = (status) => run(status, async () => {
    await api.post('/update-candidate-status/', { candidate_id: candidate.id, status });
    onUpdate({ status });
  });
  const retry = () => run('retry', async () => {
    await api.post(`/retry-evaluation/${candidate.id}/`);
    onUpdate({ status: 'Evaluating' });
  });
  const invite = () => run('invite', async () => {
    const { data } = await api.post('/interviews/schedule/', { candidate_id: candidate.id });
    onUpdate({ status: 'Interview', interview: { status: 'Pending', score: null, link: data.interview_link } });
    if (data.email_sent) toast.success(`Invitation emailed to ${candidate.email}`);
    else toast.error('The email could not be sent. Copy the link and send it yourself.', { duration: 8000 });
  });
  const copy = () => navigator.clipboard.writeText(interview.link).then(
    () => toast.success('Link copied'),
    () => toast.error('Could not copy. Select the link and copy it by hand.'),
  );

  return (
    <article ref={revealTop} className="min-w-0 scroll-mt-6">
      <Button variant="quiet" onClick={onBack} className="mb-6 lg:hidden!"><ArrowLeft size={18} aria-hidden="true" />All candidates</Button>
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="break-words text-3xl leading-tight sm:text-4xl">{candidate.name}</h2>
          <p className="mt-2 break-words text-muted">{candidate.role}, <a href={`mailto:${candidate.email}`} className="underline underline-offset-4">{candidate.email}</a></p>
          <Stage status={candidate.status} />
        </div>
        {candidate.score !== null && (
          <p className="shrink-0 text-right"><span className="font-wide block text-5xl font-semibold tabular-nums">{candidate.score}</span><span className="text-sm text-muted">out of 100</span></p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {scored && (!interview || interview.status === 'Completed') && <Button busy={busy === 'invite'} onClick={invite}>Invite to interview</Button>}
        {scored && candidate.status !== 'Shortlisted' && <Button variant="outline" busy={busy === 'Shortlisted'} onClick={() => move('Shortlisted')}>Move to shortlist</Button>}
        {scored && candidate.status !== 'Rejected' && <Button variant="outline" busy={busy === 'Rejected'} onClick={() => move('Rejected')}>Mark not selected</Button>}
        {!scored && <Button busy={busy === 'retry'} onClick={retry}>Score again</Button>}
        <Button variant="quietDanger" onClick={() => setDeleting(true)}>Delete</Button>
      </div>
      {candidate.status === 'Evaluation Failed' && <ErrorNote className="mt-6">The AI model could not score this resume. The candidate has not been told anything.</ErrorNote>}

      {interview && (
        <Section title="Interview">
          {interview.status === 'Completed' ? (
            <p>{interview.score === null ? 'Finished. The score is on its way.' : `Finished with a score of ${interview.score} out of 100.`}</p>
          ) : (
            <>
              <p className="text-muted">{interview.status === 'In_Progress' ? 'Started, not finished yet.' : 'Not started yet.'}</p>
              <p className="mt-2 break-all border border-line px-3 py-2 text-sm select-all">{interview.link}</p>
              <div className="mt-3 flex flex-wrap gap-6">
                <Button variant="quiet" onClick={copy}>Copy link</Button>
                <Button variant="quiet" busy={busy === 'invite'} onClick={invite}>Email it again</Button>
              </div>
            </>
          )}
        </Section>
      )}

      {candidate.score !== null && (
        <>
          <div className="grid gap-x-10 sm:grid-cols-2">
            <Section title="Skills found"><SkillList skills={candidate.matching_skills} empty="None of the skills in the job." /></Section>
            <Section title="Skills missing"><SkillList skills={candidate.missing_skills} missing empty="Nothing is missing." /></Section>
          </div>
          <Section title="Summary">
            <div className="max-w-[68ch] space-y-3 whitespace-pre-line leading-relaxed">
              {[candidate.summary, candidate.score_explanation, candidate.feedback].filter(Boolean).map((text) => <p key={text}>{text}</p>)}
            </div>
          </Section>
          {candidate.questions.length > 0 && (
            <Section title="Questions to ask"><ol className="max-w-[68ch] list-decimal space-y-2 pl-5 leading-relaxed">{candidate.questions.map((q) => <li key={q}>{q}</li>)}</ol></Section>
          )}
        </>
      )}
      <Section title="Resume">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!resume && !error && <Loading label="Loading the resume" />}
        {resume && <p className="mark-draw whitespace-pre-line break-words border border-line px-5 py-6 leading-relaxed sm:px-8"><Marked text={resume.resume_text} skills={candidate.matching_skills} /></p>}
      </Section>

      {deleting && (
        <ConfirmModal
          title={`Delete ${candidate.name}?`}
          action="Delete candidate"
          onConfirm={async () => { await api.delete(`/delete-candidate/${candidate.id}/`); onDeleted(); toast.success('Candidate deleted'); }}
          onClose={() => setDeleting(false)}
        >
          Their resume, score and interview are deleted too. This can’t be undone.
        </ConfirmModal>
      )}
    </article>
  );
}
