import { useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, errorMessage, useApi } from '../api';
import PageMessage from '../components/PageMessage';
import ProctoringEngine from '../components/ProctoringEngine';
import { Wordmark } from '../components/TopNav';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/Modal';
import { ErrorNote, Loading } from '../components/ui/Status';

const remindToStay = (message = 'Please stay on this page until the interview is over.') => toast(message, { id: 'stay' });

export default function InterviewPortal() {
  const { token } = useParams();
  const { data: interview, error, reload } = useApi(`/interviews/${token}/`);
  const [stage, setStage] = useState('intro'); // intro, live or finished
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      await api.post(`/interviews/${token}/start/`);
      setStage('live');
    } catch (err) {
      toast.error(errorMessage(err));
    }
    setBusy(false);
  };

  const finish = async () => {
    await api.post(`/interviews/${token}/finish/`);
    setStage('finished');
  };

  if (stage === 'live') {
    return (
      <div className="flex h-dvh flex-col bg-foam">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="font-semibold">Interview for {interview.role}</p>
          <Button onClick={() => setAsking(true)}>Finish interview</Button>
        </header>
        {/* The camera checks stay off, as before: some computers can't share the camera with the interview frame. Pass a videoRef to turn them on. */}
        <ProctoringEngine onWarning={remindToStay} />
        <iframe
          title={`Interview for ${interview.role}`}
          src={`https://bey.chat/${interview.agent_id}`}
          allow="camera *; microphone *; autoplay *; fullscreen *"
          className="min-h-0 w-full flex-1 border-0"
        />
        {asking && (
          <ConfirmModal title="Finish the interview?" action="Finish interview" variant="primary" onConfirm={finish} onClose={() => setAsking(false)}>
            Say goodbye to the interviewer and end the call first, so your last answer is kept.
          </ConfirmModal>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line px-4 py-3 sm:px-6"><Wordmark /></header>
      {error ? (
        <main className="mx-auto w-full max-w-xl px-4 py-16 sm:px-6">
          <h1 className="text-3xl leading-tight sm:text-4xl">This interview didn’t open</h1>
          <p className="mt-4 text-lg text-muted">Check that you opened the full link from your email. If it still doesn’t work, ask the hiring team for a new one.</p>
          <ErrorNote className="mt-6" onRetry={reload}>{error}</ErrorNote>
        </main>
      ) : !interview ? (
        <main className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6"><Loading label="Opening your interview" /></main>
      ) : stage === 'finished' || interview.status === 'Completed' ? (
        <PageMessage title="Your interview is finished">
          Thanks, {interview.candidate_name}. The hiring team will look at it and contact you. You can close this page.
        </PageMessage>
      ) : (
        <PageMessage
          title={`Interview for ${interview.role}`}
          actions={interview.agent_id && <Button busy={busy} onClick={start}>{interview.status === 'In_Progress' ? 'Continue interview' : 'Start interview'}</Button>}
        >
          <p>Hi {interview.candidate_name}. This is a voice conversation with an AI interviewer.</p>
          <ul className="mt-6 list-disc space-y-2 pl-5 marker:text-matcha">
            <li>Find a quiet place and allow the microphone when your browser asks.</li>
            <li>Stay on this page until you’re done.</li>
            <li>The conversation is written down, scored by an AI model and shared with the hiring team.</li>
          </ul>
          {!interview.agent_id && <ErrorNote className="mt-6 text-base">The interviewer isn’t set up on the server yet. Please tell the hiring team.</ErrorNote>}
        </PageMessage>
      )}
    </div>
  );
}
