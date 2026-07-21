import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from './ui/Button';
import { SignedIn, SignedOut, UserButton, useClerk, useUser } from '@clerk/clerk-react';

export const TopNav = () => {
  const { openSignIn } = useClerk();
  const { user } = useUser();
  const location = useLocation();
  const [scrollProgress, setScrollProgress] = useState(0);
  
  const role = user?.publicMetadata?.role;
  const isCandidatePage = location.pathname.startsWith('/candidate');
  const isHRPage = location.pathname.startsWith('/hr');

  useEffect(() => {
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollTop;
      const windowHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scroll = windowHeight === 0 ? 0 : totalScroll / windowHeight;
      setScrollProgress(scroll);
    }
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      {/* Placeholder to prevent layout shift */}
      <div className="h-20 w-full shrink-0"></div>
      
      {/* Floating Navbar Wrapper */}
      <div className="fixed top-4 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
        <nav className="pointer-events-auto w-full max-w-5xl h-14 bg-white/70 backdrop-blur-xl border border-slate-200/60 shadow-lg rounded-full flex items-center justify-between px-6 relative overflow-hidden animate-in slide-in-from-top-4 fade-in duration-700">
          
          {/* Scroll Progress Bar */}
          <div 
            className="absolute top-0 left-0 h-[3px] bg-emerald-500 rounded-full transition-all duration-150 ease-out z-50"
            style={{ width: `${scrollProgress * 100}%` }}
          />

          <div className="flex items-center gap-8 z-10">
            <Link to="/" className="font-display text-xl tracking-tight font-bold text-slate-900">Matcha AI</Link>
            <div className="hidden md:flex items-center gap-6">
              <Link to="/careers" className="font-sans text-[14px] font-medium text-slate-600 hover:text-emerald-600 transition-colors">Careers</Link>
              
              <SignedIn>
                {!isHRPage && !isCandidatePage && (
                  <Link to={role === 'hr' ? '/hr' : '/candidate'} className="font-sans text-[14px] font-medium text-slate-600 hover:text-emerald-600 transition-colors">Dashboard</Link>
                )}
                {isHRPage && (
                  <Link to="/candidate" className="font-sans text-[14px] font-medium text-slate-600 hover:text-emerald-600 transition-colors">Candidate Portal</Link>
                )}
                {isCandidatePage && role === 'hr' && (
                  <Link to="/hr" className="font-sans text-[14px] font-medium text-slate-600 hover:text-emerald-600 transition-colors">HR Dashboard</Link>
                )}
              </SignedIn>
            </div>
          </div>
          <div className="flex items-center gap-4 z-10">
            <Link to="/profile" className="font-sans text-[14px] font-medium text-slate-600 hover:text-emerald-600 transition-colors">Profile</Link>
            <SignedOut>
              <Button variant="primary" onClick={() => openSignIn()} className="text-sm px-4 py-1.5 h-[32px]">Sign In</Button>
            </SignedOut>
            <SignedIn>
              <div className="flex items-center gap-3">
                {role === 'hr' && (
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full uppercase tracking-widest">HR</span>
                )}
                <UserButton userProfileUrl="/profile" appearance={{ elements: { userButtonAvatarBox: "w-8 h-8" } }} />
              </div>
            </SignedIn>
          </div>
        </nav>
      </div>
    </>
  );
};
