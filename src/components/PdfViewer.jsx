import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getFile } from '../lib/db.js';
import { openPdf, TextLayer } from '../lib/pdf.js';
import { joinItems } from '../lib/pdfText.js';

/** Open the PDF when the document changes, and close it afterwards. */
function usePdf(docId) {
  const [state, setState] = useState({ pdf: null, error: null });
  useEffect(() => {
    let cancelled = false;
    let task = null;
    setState({ pdf: null, error: null });
    (async () => {
      const file = await getFile(docId);
      if (cancelled) return;
      if (!file) throw new Error('missing');
      task = await openPdf(file);
      const pdf = await task.promise;
      if (cancelled) task.destroy();
      else setState({ pdf, error: null });
    })().catch(() => {
      if (!cancelled) setState({ pdf: null, error: 'This document could not be opened. Delete it and add it again.' });
    });
    return () => {
      cancelled = true;
      task?.destroy();
    };
  }, [docId]);
  return state;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function Page({ pdf, number, width, evidence }) {
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  const sheetRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let render = null;
    let layer = null;
    (async () => {
      const page = await pdf.getPage(number);
      if (cancelled) return;
      const scale = width / page.getViewport({ scale: 1 }).width;
      const viewport = page.getViewport({ scale });

      // 1. The picture of the page. Extra pixels keep it sharp on phone screens.
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      sheetRef.current.style.width = `${viewport.width}px`;
      sheetRef.current.style.height = `${viewport.height}px`;
      sheetRef.current.style.setProperty('--total-scale-factor', scale);
      render = page.render({ canvas, viewport, transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0] });

      // 2. Real, invisible text on top of the picture.
      const content = await page.getTextContent();
      if (cancelled) return;
      textRef.current.replaceChildren();
      layer = new TextLayer({ textContentSource: content, container: textRef.current, viewport });
      await Promise.all([render.promise, layer.render()]);
      if (cancelled || !evidence) return;

      // 3. Mark the passage. Its start and end were saved when the PDF was split.
      const { ranges } = joinItems(content.items);
      const marked = [];
      ranges.forEach(({ start, end }, i) => {
        const div = layer.textDivs[i];
        if (!div || end === start || end <= evidence.start || start >= evidence.end) return;
        div.classList.add('evidence');
        marked.push(div);
      });
      // Scroll to the highest marked line. PDF text is not always stored from top to bottom.
      const top = Math.min(...marked.map((div) => div.getBoundingClientRect().top));
      marked.find((div) => div.getBoundingClientRect().top === top)?.scrollIntoView({ block: 'center' });
    })().catch((error) => {
      if (!cancelled && error.name !== 'RenderingCancelledException') console.error(error);
    });
    return () => {
      cancelled = true;
      render?.cancel();
      layer?.cancel();
    };
  }, [pdf, number, width, evidence]);

  return (
    <div ref={sheetRef} className="relative mx-auto bg-white shadow-[0_10px_40px_rgb(0_0_0/0.5)]">
      <canvas ref={canvasRef} className="block size-full" />
      <div ref={textRef} className="textLayer" />
    </div>
  );
}

const ZOOMS = [0.6, 0.8, 1, 1.25, 1.6, 2];

export default function PdfViewer({ doc, page, evidence, onPage, onClose }) {
  const scroller = useRef(null);
  const { pdf, error } = usePdf(doc.id);
  const available = useWidth(scroller);
  const [zoom, setZoom] = useState(2); // index in ZOOMS
  const [draft, setDraft] = useState(null); // page number while it is being typed

  useEffect(() => {
    if (!evidence) scroller.current.scrollTop = 0;
  }, [page, doc.id, evidence]);

  const go = (n) => onPage(Math.min(Math.max(n, 1), doc.pages));
  const commit = () => {
    const n = parseInt(draft, 10);
    if (n) go(n);
    setDraft(null);
  };
  const width = Math.min(available, 860) * ZOOMS[zoom];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 h-14 shrink-0 border-b border-line px-3">
        <p className="min-w-0 flex-1 truncate font-semibold" title={doc.name}>{doc.name}</p>
        <button className="icon-btn" disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">
          <ChevronLeft size={18} />
        </button>
        <input
          className="h-8 w-11 rounded-md border border-line-strong bg-night text-center"
          inputMode="numeric"
          aria-label="Page number"
          value={draft ?? page}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <span className="px-1 whitespace-nowrap text-soft">of {doc.pages}</span>
        <button className="icon-btn" disabled={page >= doc.pages} onClick={() => go(page + 1)} aria-label="Next page">
          <ChevronRight size={18} />
        </button>
        <button className="icon-btn" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label="Zoom out">
          <ZoomOut size={18} />
        </button>
        <button className="icon-btn" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label="Zoom in">
          <ZoomIn size={18} />
        </button>
        <button className="icon-btn" onClick={onClose} aria-label="Close document">
          <X size={18} />
        </button>
      </div>
      {/* scrollbar-gutter stops the page from resizing in a loop when a scrollbar appears */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto p-4 [scrollbar-gutter:stable] md:p-6">
        {error && <p className="text-alert" role="alert">{error}</p>}
        {!error && !pdf && <p className="text-soft">Opening the document…</p>}
        {pdf && available > 0 && <Page pdf={pdf} number={page} width={width} evidence={evidence} />}
      </div>
    </div>
  );
}
