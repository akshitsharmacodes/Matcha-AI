import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/api`,
});

api.interceptors.request.use(async (config) => {
  const token = await window.Clerk?.session?.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function errorMessage(err) {
  if (!err.response) return 'Can’t reach the server. Check your connection and try again.';
  return err.response.data?.error || err.response.data?.detail || 'The server hit a problem. Try again in a minute.';
}

/** Loads `path` and keeps the last good data on screen when a reload fails. */
export function useApi(path) {
  const [result, setResult] = useState({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    api.get(path).then(
      ({ data }) => { if (!stale) setResult({ path, data }); },
      (err) => {
        if (!stale) setResult((old) => ({ path, data: old.path === path ? old.data : undefined, error: errorMessage(err) }));
      },
    );
    return () => { stale = true; };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((update) => setResult((old) => ({ ...old, data: update(old.data) })), []);
  const { data, error } = result.path === path ? result : {};
  return { data, error, reload, setData };
}
