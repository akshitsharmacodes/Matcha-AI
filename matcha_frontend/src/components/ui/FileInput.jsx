import { useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { ErrorNote } from './Status';

const MAX_BYTES = 5 * 1024 * 1024; // same limit as the server

/** Picks or drops one PDF. */
export default function FileInput({ label, file, onChange }) {
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);

  const pick = (picked) => {
    if (!picked) return;
    const problem = !picked.name.toLowerCase().endsWith('.pdf') ? 'Choose a PDF file.' : picked.size > MAX_BYTES ? 'This PDF is larger than 5 MB. Choose a smaller one.' : null;
    setError(problem);
    onChange(problem ? null : picked);
  };

  return (
    <div>
      <p className="font-semibold">{label}</p>
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
        className={`mt-1.5 flex cursor-pointer items-center gap-3 rounded-md border-2 border-dashed px-4 py-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-matcha ${dragging ? 'border-leaf bg-foam' : 'border-[#8b978f] hover:bg-foam'}`}
      >
        {file ? <FileText size={22} className="shrink-0 text-leaf" aria-hidden="true" /> : <Upload size={22} className="shrink-0 text-muted" aria-hidden="true" />}
        <span className="min-w-0">
          <span className="block truncate font-semibold">{file ? file.name : 'Choose a PDF or drop it here'}</span>
          <span className="block text-sm text-muted">{file ? 'Choose another file' : 'Up to 5 MB, with text that can be selected'}</span>
        </span>
        <input type="file" accept="application/pdf,.pdf" aria-label={label} className="sr-only" onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
      </label>
      {error && <ErrorNote className="mt-2">{error}</ErrorNote>}
    </div>
  );
}
