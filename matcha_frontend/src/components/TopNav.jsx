import { Link, NavLink } from 'react-router-dom';
import { UserButton, useClerk } from '@clerk/clerk-react';
import { useProfile } from '../profile';
import { Button } from './ui/Button';

const linkStyle = ({ isActive }) =>
  `py-1 font-semibold underline-offset-8 decoration-2 ${isActive ? 'underline decoration-matcha' : 'text-muted hover:text-ink'}`;

export function Wordmark() {
  return (
    <Link to="/" aria-label="Matcha home" className="font-wide text-2xl font-bold tracking-tight">
      <mark className="mx-0 px-[0.15em]">match</mark>a
    </Link>
  );
}

export function TopNav() {
  const { status, isHr } = useProfile();
  const { openSignIn } = useClerk();
  return (
    <header className="border-b border-line bg-paper">
      <nav aria-label="Main" className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:gap-x-8 sm:px-6">
        <Wordmark />
        <div className="order-last flex w-full gap-6 sm:order-none sm:ml-4 sm:w-auto sm:flex-1 sm:gap-8">
          <NavLink to="/careers" className={linkStyle}>Open roles</NavLink>
          {status !== 'signedOut' && <NavLink to="/profile" className={linkStyle}>Your applications</NavLink>}
          <NavLink to="/hr" className={linkStyle}>{isHr ? 'Candidates' : 'Hiring'}</NavLink>
        </div>
        <div className="ml-auto flex min-h-10 items-center">
          {status === 'signedOut' ? <Button onClick={() => openSignIn()}>Sign in</Button> : <UserButton />}
        </div>
      </nav>
    </header>
  );
}
