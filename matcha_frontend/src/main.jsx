import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider } from '@clerk/clerk-react';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!PUBLISHABLE_KEY) {
  throw new Error('VITE_CLERK_PUBLISHABLE_KEY is missing. Add it to matcha_frontend/.env.local.');
}

const appearance = {
  variables: { colorPrimary: '#1f3d2b', colorText: '#16211b', borderRadius: '6px', fontFamily: 'Archivo, system-ui, sans-serif' },
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} appearance={appearance} afterSignOutUrl="/">
      <ErrorBoundary><App /></ErrorBoundary>
    </ClerkProvider>
  </React.StrictMode>
);
