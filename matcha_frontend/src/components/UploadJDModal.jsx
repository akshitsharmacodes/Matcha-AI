import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../api';
import { Button } from './ui/Button';
import FileInput from './ui/FileInput';
import { Modal } from './ui/Modal';
import { ErrorNote } from './ui/Status';
import { TextInput } from './ui/TextInput';

/** Posts a new job, or edits `job` when it is given. */
export default function UploadJDModal({ job, onClose, onSaved }) {
  const [title, setTitle] = useState(job?.title || '');
  const [text, setText] = useState(job?.raw_text || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    if (!file && !text.trim()) return setError('Add a description or upload a PDF.');
    setBusy(true);
    try {
      if (job) {
        await api.put(`/edit-jd/${job.id}/`, { title, raw_text: text });
      } else {
        const form = new FormData();
        form.append('title', title);
        if (file) form.append('file', file);
        else form.append('raw_text', text);
        await api.post('/upload-jd/', form);
      }
      toast.success(job ? 'Changes saved' : 'Job posted');
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal wide title={job ? 'Edit job' : 'Post a job'} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <TextInput label="Job title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} required autoFocus />
        {!job && <FileInput label="Description as a PDF" file={file} onChange={(picked) => { setFile(picked); setError(null); }} />}
        {!file && (
          <TextInput
            multiline
            label={job ? 'Description' : 'Or paste the description'}
            hint={job ? 'People who already applied keep their score.' : 'List the skills by name. Resumes are scored against this text.'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={job ? 12 : 7}
          />
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>{job ? 'Save changes' : 'Post job'}</Button>
        </div>
      </form>
    </Modal>
  );
}
