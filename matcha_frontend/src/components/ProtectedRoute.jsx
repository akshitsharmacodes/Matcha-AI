import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useClerk } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import { errorMessage } from '../api';
import { useProfile } from '../profile';
import PageMessage from './PageMessage';
import { Button } from './ui/Button';
import { ErrorNote, Loading } from './ui/Status';

/** Shows the page only to people allowed to see it, and tells everyone else what to do. The server checks again. */
export default function ProtectedRoute({ hrOnly = false, children }) {
  const { status, isHr, error, retry } = useProfile();
  const { openSignIn } = useClerk();

  if (status === 'loading' || status === 'error') {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {status === 'loading' ? <Loading label="Loading your account" /> : <ErrorNote onRetry={retry}>{error}</ErrorNote>}
      </main>
    );
  }
  if (status === 'signedOut') {
    return (
      <PageMessage
        title={hrOnly ? 'Sign in to hire with Matcha' : 'Sign in to see your applications'}
        actions={<Button onClick={() => openSignIn({ forceRedirectUrl: window.location.href, signUpForceRedirectUrl: window.location.href })}>Sign in</Button>}
      >
        {hrOnly
          ? 'After you sign in, you can ask for hiring access. An admin approves each request.'
          : 'You can follow each application here and withdraw it at any time.'}
      </PageMessage>
    );
  }
  return hrOnly && !isHr ? <HiringAccess /> : children;
}

function HiringAccess() {
  const { profile, setRole, retry } = useProfile();
  const [busy, setBusy] = useState(false);
  const pending = profile.role === 'hr';

  const change = async (role) => {
    setBusy(true);
    try {
      await setRole(role);
    } catch (err) {
      toast.error(errorMessage(err));
    }
    setBusy(false);
  };

  return pending ? (
    <PageMessage
      title="Your request is waiting for approval"
      actions={<>
        <Button onClick={retry}>Check again</Button>
        <Button variant="quiet" busy={busy} onClick={() => change('candidate')}>Cancel request</Button>
      </>}
    >
      An admin has to approve hiring access before you can see candidates. You can still apply for roles in the meantime.
    </PageMessage>
  ) : (
    <PageMessage
      title="This page is for hiring teams"
      actions={<>
        <Button busy={busy} onClick={() => change('hr')}>Ask for hiring access</Button>
        <Button as={Link} variant="quiet" to="/careers">See open roles</Button>
      </>}
    >
      Hiring access lets you post jobs, read resumes and invite people to interviews. An admin approves each request.
    </PageMessage>
  );
}
