import { useState } from 'react';
import { ArrowUp, Paperclip, Square } from 'lucide-react';
import { UploadButton } from './ui.jsx';

/** The question box. Used on the dashboard and in the chat. */
export default function Composer({ canAsk, busy, onAsk, onStop, onFiles, placeholder, autoFocus = false }) {
  const [draft, setDraft] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy || !canAsk) return;
    setDraft('');
    onAsk(question);
  };
  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-1 rounded-2xl border border-line-strong bg-raised p-2 shadow-lift transition-colors focus-within:border-sky"
    >
      <UploadButton onFiles={onFiles} className="icon-btn size-10 enabled:hover:bg-line" label="Add PDFs"><Paperclip size={18} /></UploadButton>
      <textarea
        className="field-sizing-content max-h-44 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 outline-none placeholder:text-soft disabled:cursor-not-allowed"
        rows={1}
        aria-label="Your question"
        placeholder={placeholder}
        value={draft}
        disabled={!canAsk}
        autoFocus={autoFocus}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
        }}
      />
      {busy ? (
        <button type="button" className="btn btn-plain size-10 rounded-xl px-0" onClick={onStop} aria-label="Stop"><Square size={14} fill="currentColor" /></button>
      ) : (
        <button className="btn btn-main size-10 rounded-xl px-0" disabled={!draft.trim() || !canAsk} aria-label="Ask"><ArrowUp size={19} /></button>
      )}
    </form>
  );
}
