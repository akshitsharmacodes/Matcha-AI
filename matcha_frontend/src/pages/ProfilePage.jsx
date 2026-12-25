import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, useApi } from '../api';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/Modal';
import { ErrorNote, Loading, Stage } from '../components/ui/Status';

const day = (date) => new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const nextStep = (application) => {
  if (application.status === 'Under Review') return 'Your resume is being compared with the job.';
  if (application.status === 'Shortlisted') return 'You’re on the shortlist. The hiring team sends the interview link next.';
  if (application.status === 'Rejected') return 'The team is moving forward with other candidates for this role.';
  if (application.interview?.status === 'Completed') return 'Interview finished. The hiring team has it now.';
  return 'Your interview is ready. Take it whenever suits you.';
};

export default function ProfilePage() {
  const { data: applications, error, reload, setData } = useApi('/get-my-applications/');
  const [withdrawing, setWithdrawing] = useState(null);

  const waiting = applications?.some((a) => a.status === 'Under Review');
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(reload, 10000);
    return () => clearInterval(timer);
  }, [waiting, reload]);

  const withdraw = async () => {
    await api.delete(`/revoke-application/${withdrawing.id}/`);
    setData((old) => old.filter((a) => a.id !== withdrawing.id));
    toast.success('Application withdrawn');
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
      <h1 className="text-4xl leading-tight sm:text-5xl">Your applications</h1>
      {error && <ErrorNote className="mt-8" onRetry={reload}>{error}</ErrorNote>}
      {!applications && !error && <Loading label="Loading your applications" />}
      {applications?.length === 0 && (
        <div className="mt-6">
          <p className="text-lg text-muted">You haven’t applied for anything yet.</p>
          <Button as={Link} to="/careers" className="mt-5">See open roles</Button>
        </div>
      )}
      {applications?.length > 0 && (
        <ul className="mt-8 border-b border-line">
          {applications.map((application) => (
            <li key={application.id} className="grid gap-x-8 gap-y-3 border-t border-line py-6 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <h2 className="text-xl leading-snug">{application.role}</h2>
                <p className="mt-1 flex flex-wrap gap-x-4 text-muted">
                  <Stage status={application.status} />
                  <span className="text-sm">Applied {day(application.applied_on)}</span>
                </p>
                <p className="mt-2 text-muted">{nextStep(application)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                {application.interview && application.interview.status !== 'Completed' && (
                  <Button as={Link} to={`/interview/${application.interview.token}`}>Open interview</Button>
                )}
                <Button variant="quietDanger" onClick={() => setWithdrawing(application)}>Withdraw</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {withdrawing && (
        <ConfirmModal title={`Withdraw from ${withdrawing.role}?`} action="Withdraw application" onConfirm={withdraw} onClose={() => setWithdrawing(null)}>
          Your resume, score and any interview for this role are deleted. This can’t be undone, but you can apply again.
        </ConfirmModal>
      )}
    </main>
  );
}
