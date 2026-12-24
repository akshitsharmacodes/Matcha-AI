import { createContext, useContext } from 'react';

export const ProfileContext = createContext(null);

/** { status: 'loading' | 'signedOut' | 'ready' | 'error', profile, isHr, error, retry, setRole } */
export const useProfile = () => useContext(ProfileContext);
