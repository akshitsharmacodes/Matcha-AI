import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { errorMessage } from '../../api';
import { Button } from './Button';
import { ErrorNote } from './Status';

/** Render it to open it. The native dialog handles focus and the Escape key. */
export function Modal({ title, onClose, wide = false, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg bg-paper p-6 text-ink sm:p-8 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-2xl leading-tight">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-2 rounded-md p-2 text-muted hover:text-ink">
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Asks before something that can't be undone. Stays open with the reason if it fails. */
export function ConfirmModal({ title, children, action, variant = 'danger', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-muted">{children}</div>
      {error && <ErrorNote className="mt-4">{error}</ErrorNote>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant={variant} busy={busy} onClick={confirm}>{action}</Button>
      </div>
    </Modal>
  );
}
