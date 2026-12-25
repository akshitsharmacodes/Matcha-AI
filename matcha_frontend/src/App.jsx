import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import PageMessage from './components/PageMessage';
import ProfileProvider from './components/ProfileProvider';
import ProtectedRoute from './components/ProtectedRoute';
import { TopNav } from './components/TopNav';
import { Button } from './components/ui/Button';
import { Loading } from './components/ui/Status';
import LandingPage from './pages/LandingPage';

// Each page is its own download, so a visitor only gets the code for the page they open.
const CareersPage = lazy(() => import('./pages/CareersPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const HRDashboard = lazy(() => import('./pages/HRDashboard'));
const InterviewPortal = lazy(() => import('./pages/InterviewPortal'));

const pageLoading = <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6"><Loading label="Loading" /></div>;

function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <TopNav />
      <ErrorBoundary key={pathname}>
        <Suspense fallback={pageLoading}><Outlet /></Suspense>
      </ErrorBoundary>
      <Footer />
    </div>
  );
}

const notFound = (
  <PageMessage title="There’s no page here" actions={<Button as={Link} to="/careers">See open roles</Button>}>
    The link may be old or mistyped.
  </PageMessage>
);

const brokenInterviewLink = (
  <PageMessage title="This interview link is incomplete" actions={<Button as={Link} to="/profile">Your applications</Button>}>
    Open the full link from your email, or start the interview from your applications.
  </PageMessage>
);

export default function App() {
  return (
    <ProfileProvider>
      <Toaster position="bottom-center" toastOptions={{ style: { background: '#1f3d2b', color: '#fff', borderRadius: '6px', overflowWrap: 'anywhere' } }} />
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/candidate" element={<Navigate to="/careers" replace />} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/hr" element={<ProtectedRoute hrOnly><HRDashboard /></ProtectedRoute>} />
            <Route path="/interview" element={brokenInterviewLink} />
            <Route path="*" element={notFound} />
          </Route>
          <Route path="/interview/:token" element={<ErrorBoundary><Suspense fallback={pageLoading}><InterviewPortal /></Suspense></ErrorBoundary>} />
        </Routes>
      </BrowserRouter>
    </ProfileProvider>
  );
}
