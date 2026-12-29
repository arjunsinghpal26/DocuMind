import { useCallback, useEffect, useRef, useState } from 'react';
import { splitPages } from '../lib/chunk.js';
import * as db from '../lib/db.js';
import { BrowserEmbeddings } from '../lib/embeddings.js';
import { openPdf } from '../lib/pdf.js';
import { extractPages, hideRepeatedLines } from '../lib/pdfText.js';
import { ensureSession, supabase } from '../lib/supabase.js';
import { PassageStore } from '../lib/vectorStore.js';

const store = new PassageStore(new BrowserEmbeddings(), { client: supabase });

/** Read a PDF, split it, turn it into vectors and save them in Supabase. */
async function indexPdf(file, report) {
  const started = performance.now();
  report('Reading', 0);
  const task = await openPdf(file);
  try {
    const pdf = await task.promise;
    const pages = await extractPages(pdf, (p) => report('Reading', p));
    const passages = await splitPages(hideRepeatedLines(pages));
    if (!passages.length)
      throw new Error('This PDF has no text in it. It is probably a scan, and scans need text recognition (OCR) first.');

    const id = crypto.randomUUID();
    for (const passage of passages) Object.assign(passage.metadata, { docId: id, docName: file.name });

    report('Learning', 0);
    await ensureSession();
    const embeddings = new BrowserEmbeddings({ onProgress: (p) => report('Learning', p) });
    const doc = {
      id,
      name: file.name,
      size: file.size,
      pages: pdf.numPages,
      passages: passages.length,
      selected: true,
      addedAt: Date.now(),
    };
    try {
      await new PassageStore(embeddings, { client: supabase }).addDocuments(passages);
      doc.tookMs = Math.round(performance.now() - started); // shown in the activity list
      await db.saveDocument(doc, file);
    } catch (error) {
      await store.deleteDocument(id).catch(() => {}); // do not leave half a document behind
      throw error;
    }
    return doc;
  } finally {
    task.destroy();
  }
}

function friendlyError(error) {
  if (error.name === 'PasswordException') return 'This PDF is locked with a password. Remove the password and add it again.';
  if (error.name === 'InvalidPDFException') return 'This file is damaged or is not a real PDF.';
  if (error.name === 'QuotaExceededError') return 'Your browser storage is full. Delete a document and try again.';
  return error.message;
}

export function useDocuments() {
  const [documents, setDocuments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [jobs, setJobs] = useState([]); // files being added, and files that failed
  const queue = useRef(Promise.resolve()); // one file at a time keeps memory low

  useEffect(() => {
    db.listDocuments()
      .then(setDocuments)
      .catch(() =>
        setJobs([{ id: 'storage', name: 'Saved documents', error: 'This browser is blocking storage. Private windows often do this.' }]),
      )
      .finally(() => setLoaded(true));
  }, []);

  const addFiles = useCallback((files, onAdded = () => {}) => {
    for (const file of files) {
      const id = crypto.randomUUID();
      const update = (change) => setJobs((all) => all.map((job) => (job.id === id ? { ...job, ...change } : job)));
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      setJobs((all) => [
        ...all,
        { id, name: file.name, stage: 'Waiting', progress: 0, error: isPdf ? null : 'Only PDF files work here.' },
      ]);
      if (!isPdf) continue;
      queue.current = queue.current.then(async () => {
        try {
          const doc = await indexPdf(file, (stage, progress) => update({ stage, progress }));
          setDocuments((all) => [doc, ...all]);
          setJobs((all) => all.filter((job) => job.id !== id));
          onAdded(doc);
        } catch (error) {
          update({ error: friendlyError(error) });
        }
      });
    }
  }, []);

  const dismissJob = (id) => setJobs((all) => all.filter((job) => job.id !== id));

  const toggle = (doc) => {
    const next = { ...doc, selected: !doc.selected };
    setDocuments((all) => all.map((d) => (d.id === doc.id ? next : d)));
    db.updateDocument(next).catch(() => {});
  };

  /** Use exactly this document for answers. */
  const selectOnly = (id) => {
    const next = documents.map((d) => ({ ...d, selected: d.id === id }));
    setDocuments(next);
    for (const doc of next) db.updateDocument(doc).catch(() => {});
  };

  const remove = async (id) => {
    try {
      await ensureSession();
      await store.deleteDocument(id);
      await db.deleteDocument(id);
    } catch (error) {
      throw new Error(`The document was not deleted. ${error.message}`);
    }
    setDocuments((all) => all.filter((d) => d.id !== id));
  };

  const ticked = documents.filter((d) => d.selected);
  const selection = {
    documentIds: ticked.map((d) => d.id),
    passages: ticked.reduce((sum, d) => sum + d.passages, 0),
  };

  return { documents, loaded, jobs, store, selection, addFiles, dismissJob, toggle, selectOnly, remove };
}
