import { useEffect, useRef, useState } from 'react';
import PdfViewer from './PdfViewer.jsx';

const WIDE = '(min-width: 1200px)';

function useWideScreen() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const query = matchMedia(WIDE);
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

function Drawer({ onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label="Document"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-3xl animate-drawer border-l border-line bg-rail p-0 text-ink backdrop:bg-black/60"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      {children}
    </dialog>
  );
}

/** Beside the chat on wide screens, so the answer and its proof are visible together. A drawer everywhere else. */
export default function ViewerPanel({ view, doc, beside, onView, onClose }) {
  const wide = useWideScreen();
  const viewer = (
    <PdfViewer
      doc={doc}
      page={view.page}
      evidence={view.evidence}
      onPage={(page) => onView({ docId: doc.id, page, evidence: null })}
      onClose={onClose}
    />
  );
  if (beside && wide)
    return <section className="w-[46%] max-w-3xl shrink-0 border-l border-line bg-rail" aria-label="Document">{viewer}</section>;
  return <Drawer onClose={onClose}>{viewer}</Drawer>;
}
