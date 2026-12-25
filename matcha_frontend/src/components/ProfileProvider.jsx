import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { api, errorMessage } from '../api';
import { ProfileContext } from '../profile';

/** Loads the signed-in person's role once and shares it, so pages don't each ask the server. */
export default function ProfileProvider({ children }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let stale = false;
    api.get('/me/').then(
      ({ data }) => { if (!stale) setResult({ userId, profile: data }); },
      (err) => { if (!stale) setResult({ userId, error: errorMessage(err) }); },
    );
    return () => { stale = true; };
  }, [isLoaded, isSignedIn, userId, attempt]);

  const value = useMemo(() => {
    const current = result?.userId === userId ? result : null;
    let status = 'loading';
    if (isLoaded && !isSignedIn) status = 'signedOut';
    else if (isLoaded && current) status = current.profile ? 'ready' : 'error';
    const profile = status === 'ready' ? current.profile : null;
    return {
      status,
      profile,
      isHr: profile?.role === 'hr' && profile.is_hr_approved,
      error: current?.error,
      retry: () => { setResult(null); setAttempt((n) => n + 1); },
      setRole: async (role) => {
        const { data } = await api.post('/sync-user/', { role });
        setResult({ userId, profile: data });
      },
    };
  }, [isLoaded, isSignedIn, userId, result]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
