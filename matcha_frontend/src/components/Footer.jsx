import { Link } from 'react-router-dom';
import { Wordmark } from './TopNav';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-6 text-muted sm:px-6">
        <Wordmark />
        <div className="flex gap-6">
          <Link to="/careers" className="hover:text-ink">Open roles</Link>
          <Link to="/hr" className="hover:text-ink">Hiring</Link>
        </div>
      </div>
    </footer>
  );
}
