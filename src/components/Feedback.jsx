import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

const FeedbackContext = createContext(null);

/** const { toast, confirm } = useFeedback() */
export const useFeedback = () => useContext(FeedbackContext);

function ConfirmDialog({ title, text, action, onAnswer }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      className="panel m-auto w-[min(26rem,calc(100vw-2rem))] animate-enter p-6 text-ink backdrop:bg-black/60"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
    >
      <h2 id="confirm-title" className="text-lg font-bold break-words">{title}</h2>
      <p className="mt-2 text-soft">{text}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn btn-plain" onClick={() => onAnswer(false)}>Cancel</button>
        <button className="btn btn-danger" onClick={() => onAnswer(true)}>{action}</button>
      </div>
    </dialog>
  );
}

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);

  const dismiss = (id) => setToasts((all) => all.filter((t) => t.id !== id));
  const toast = useCallback((message, kind = 'good') => {
    const id = crypto.randomUUID();
    setToasts((all) => [...all.slice(-2), { id, message, kind }]);
    setTimeout(() => dismiss(id), kind === 'good' ? 4000 : 9000);
  }, []);
  const confirm = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), []);
  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext value={value}>
      {children}
      {question && (
        <ConfirmDialog
          {...question}
          onAnswer={(answer) => {
            question.resolve(answer);
            setQuestion(null);
          }}
        />
      )}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-end gap-2 md:bottom-6" role="status">
        {toasts.map(({ id, message, kind }) => (
          <div key={id} className="pointer-events-auto flex max-w-sm animate-enter items-start gap-3 rounded-xl border border-line-strong bg-raised py-3 pr-2 pl-4 shadow-lift">
            {kind === 'good' ? <CircleCheck size={18} className="mt-0.5 shrink-0 text-good" /> : <CircleAlert size={18} className="mt-0.5 shrink-0 text-alert" />}
            <p className="min-w-0 break-words">{message}</p>
            <button className="icon-btn -my-1.5 size-8" onClick={() => dismiss(id)} aria-label="Dismiss"><X size={16} /></button>
          </div>
        ))}
      </div>
    </FeedbackContext>
  );
}
