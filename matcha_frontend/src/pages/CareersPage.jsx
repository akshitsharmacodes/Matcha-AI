import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useClerk, useUser } from '@clerk/clerk-react';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage, useApi } from '../api';
import UploadJDModal from '../components/UploadJDModal';
import { Button } from '../components/ui/Button';
import FileInput from '../components/ui/FileInput';
import { ConfirmModal } from '../components/ui/Modal';
import { ErrorNote, Loading } from '../components/ui/Status';
import { TextInput } from '../components/ui/TextInput';
import { useProfile } from '../profile';
import { revealTop } from '../reveal';

const day = (date) => new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function CareersPage() {
  const { data: jobs, error, reload, setData } = useApi('/get-jds/');
  const { isHr } = useProfile();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null); // 'new', 'edit' or 'delete'

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (jobs || []).filter((job) => {
    const text = `${job.title} ${job.raw_text}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const chosenId = Number(params.get('job'));
  const selected = (jobs || []).find((job) => job.id === chosenId);

  // Wide screens have room next to the list, so open the newest role there instead of leaving it empty.
  const firstId = jobs?.[0]?.id;
  useEffect(() => {
    if (firstId && !chosenId && window.matchMedia('(min-width: 64rem)').matches) setParams({ job: firstId }, { replace: true });
  }, [firstId, chosenId, setParams]);

  const deleteJob = async () => {
    await api.delete(`/delete-jd/${selected.id}/`);
    setData((old) => old.filter((job) => job.id !== selected.id));
    setParams({});
    toast.success('Job deleted');
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
      <div className={`flex-wrap items-end justify-between gap-4 ${selected ? 'hidden lg:flex' : 'flex'}`}>
        <h1 className="text-4xl leading-tight sm:text-5xl">Open roles</h1>
        {isHr && <Button onClick={() => setModal('new')}>Post a job</Button>}
      </div>

      {error && <ErrorNote className="mt-8" onRetry={reload}>{error}</ErrorNote>}
      {!jobs && !error && <Loading label="Loading open roles" />}
      {jobs?.length === 0 && <p className="mt-8 text-lg text-muted">No roles are open right now. New ones appear here as soon as they’re posted.</p>}

      {jobs?.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
          <div className={selected ? 'hidden lg:block' : ''}>
            <TextInput label="Search roles or skills" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="For example, Python" />
            <ul className="mt-5 border-b border-line">
              {shown.map((job) => (
                <li key={job.id}>
                  <Link
                    to={`?job=${job.id}`}
                    aria-current={job === selected ? 'true' : undefined}
                    className={`block border-t border-line py-3.5 ${job === selected ? 'bg-foam px-4 shadow-[inset_4px_0_0_var(--color-leaf)]' : 'hover:bg-foam hover:px-4'}`}
                  >
                    <span className="block text-lg font-semibold leading-snug">{job.title}</span>
                    <span className="text-sm text-muted">Posted {day(job.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="mt-4 text-muted">No role mentions “{query}”. Try a broader word.</p>}
          </div>

          {selected ? (
            <article key={selected.id} ref={revealTop} className="min-w-0 scroll-mt-6">
              <Button as={Link} variant="quiet" to="/careers" className="mb-6 lg:hidden!"><ArrowLeft size={18} aria-hidden="true" />All roles</Button>
              <h2 className="text-3xl leading-tight sm:text-4xl">{selected.title}</h2>
              <p className="mt-2 text-muted">Posted {day(selected.created_at)}</p>
              {isHr && (
                <div className="mt-4 flex gap-6">
                  <Button variant="quiet" onClick={() => setModal('edit')}>Edit</Button>
                  <Button variant="quietDanger" onClick={() => setModal('delete')}>Delete</Button>
                </div>
              )}
              <p className="mt-8 max-w-[68ch] whitespace-pre-line break-words leading-relaxed">{selected.raw_text}</p>
              <ApplyForm job={selected} />
            </article>
          ) : (
            <p className="hidden pt-9 text-lg text-muted lg:block">Pick a role to read about it and apply.</p>
          )}
        </div>
      )}

      {(modal === 'new' || modal === 'edit') && <UploadJDModal job={modal === 'edit' ? selected : null} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === 'delete' && (
        <ConfirmModal title={`Delete “${selected.title}”?`} action="Delete job" onConfirm={deleteJob} onClose={() => setModal(null)}>
          Every application to this job is deleted too. This can’t be undone.
        </ConfirmModal>
      )}
    </main>
  );
}

function ApplyForm({ job }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { openSignIn } = useClerk();
  const [form, setForm] = useState({});
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  const name = form.name ?? user?.fullName ?? '';
  const email = form.email ?? user?.primaryEmailAddress?.emailAddress ?? '';

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Attach your resume as a PDF.');
    setBusy(true);
    setError(null);
    const body = new FormData();
    Object.entries({ jd_id: job.id, name, email, file }).forEach(([key, value]) => body.append(key, value));
    try {
      await api.post('/upload-resume/', body);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="apply" className="mt-10 max-w-2xl bg-foam p-5 sm:p-8">
      <h3 id="apply" className="text-2xl">{sent ? 'Application sent' : 'Apply for this role'}</h3>
      {sent ? (
        <div role="status">
          <p className="mt-2 leading-relaxed text-muted">Your resume is being compared with the job now. The result appears in your applications, usually within a minute or two.</p>
          <Button as={Link} to="/profile" className="mt-5">See your applications</Button>
        </div>
      ) : !isLoaded ? (
        <Loading label="Checking your account" />
      ) : !isSignedIn ? (
        <>
          <p className="mt-2 leading-relaxed text-muted">Sign in first, so only you can see or withdraw your application.</p>
          <Button className="mt-5" onClick={() => openSignIn({ forceRedirectUrl: window.location.href, signUpForceRedirectUrl: window.location.href })}>Sign in to apply</Button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Name" autoComplete="name" value={name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={255} />
            <TextInput label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <FileInput label="Resume" file={file} onChange={(picked) => { setFile(picked); setError(null); }} />
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" busy={busy}>Send application</Button>
        </form>
      )}
    </section>
  );
}
