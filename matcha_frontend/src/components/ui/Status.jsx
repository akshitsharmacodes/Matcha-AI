import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './Button';

/** The first request can take a minute while the free server starts, so say so instead of just spinning. */
export function Loading({ label }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="flex items-start gap-3 py-10 text-muted">
      <Loader2 size={20} className="mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
      <p>
        {label}
        {slow && <span className="block">The server was asleep and is starting up. This can take about a minute.</span>}
      </p>
    </div>
  );
}

export function ErrorNote({ children, onRetry, className = '' }) {
  return (
    <div role="alert" className={`flex items-start gap-3 rounded-md border border-danger/40 px-4 py-3 text-danger ${className}`}>
      <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <p>{children}</p>
        {onRetry && <Button variant="quietDanger" onClick={onRetry} className="mt-1">Try again</Button>}
      </div>
    </div>
  );
}

const stages = {
  Applied: ['Not scored yet', 'text-muted'],
  Evaluating: ['Scoring', 'text-muted'],
  'Evaluation Failed': ['Scoring failed', 'text-danger'],
  'Under Review': ['Being reviewed', 'text-amber'],
  Shortlisted: ['Shortlisted', 'text-leaf'],
  Interview: ['Interview', 'text-leaf'],
  Rejected: ['Not selected', 'text-muted'],
};

export function Stage({ status }) {
  const [label, color] = stages[status] || [status, 'text-muted'];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${color}`}>
      {status === 'Evaluating' && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {label}
    </span>
  );
}
