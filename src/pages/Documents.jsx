import { useState } from 'react';
import { CircleAlert, LoaderCircle, MessageSquareText, Trash2, Upload, X } from 'lucide-react';
import { useFeedback } from '../components/Feedback.jsx';
import Thumbnail from '../components/Thumbnail.jsx';
import { jobProgress, jobStatus, PageHeader, ProgressBar, SearchField, Segments, Switch, UploadButton } from '../components/ui.jsx';
import { fileSize, filterDocuments, plural, timeAgo } from '../lib/format.js';

function JobCard({ job, onDismiss }) {
  return (
    <li className={`panel flex flex-col p-4 ${job.error ? 'border-alert/50' : ''}`}>
      <div className="flex items-start gap-3">
        {job.error ? <CircleAlert size={20} className="mt-0.5 shrink-0 text-alert" /> : <LoaderCircle size={20} className="mt-0.5 shrink-0 animate-spin text-sky" />}
        <p className="min-w-0 flex-1 font-semibold break-words">{job.name}</p>
        {job.error && <button className="icon-btn -mt-1.5 -mr-1.5" onClick={onDismiss} aria-label={`Dismiss message about ${job.name}`}><X size={16} /></button>}
      </div>
      <p className={`mt-2 text-sm ${job.error ? 'text-alert' : 'text-soft'}`}>{job.error ?? jobStatus(job)}</p>
      {!job.error && <div className="mt-auto pt-4"><ProgressBar value={jobProgress(job)} label={`Adding ${job.name}`} /></div>}
    </li>
  );
}

function DocumentCard({ doc, onOpen, onAsk, onToggle, onDelete }) {
  return (
    <li className={`panel group flex flex-col overflow-hidden transition-colors hover:border-line-strong ${doc.selected ? '' : 'opacity-75'}`}>
      <button className="relative h-44 overflow-hidden bg-raised px-8 pt-5" onClick={() => onOpen(doc)} aria-label={`Open ${doc.name}`}>
        <Thumbnail docId={doc.id} className="mx-auto aspect-[1/1.414] w-full max-w-52 rounded-t-md shadow-[0_8px_24px_rgb(0_0_0/0.5)] transition-transform duration-200 group-hover:-translate-y-1.5" />
      </button>
      <div className="flex flex-1 flex-col border-t border-line p-4">
        <h3 className="line-clamp-2 font-semibold break-words" title={doc.name}>{doc.name}</h3>
        <p className="mt-1 text-sm text-soft">{plural(doc.pages, 'page')}, {plural(doc.passages, 'passage')}</p>
        <p className="text-sm text-soft">{fileSize(doc.size)}, added {timeAgo(doc.addedAt)}</p>
        <div className="mt-3 flex items-center gap-2.5 text-sm">
          <Switch checked={doc.selected} onChange={() => onToggle(doc)} label={`Use ${doc.name} for answers`} />
          <span className={doc.selected ? 'text-ink' : 'text-soft'}>{doc.selected ? 'Ready, used for answers' : 'Ready, not used'}</span>
        </div>
        <div className="mt-auto flex gap-1 pt-4">
          <button className="btn btn-plain min-h-9 flex-1 px-3 text-sm" onClick={() => onAsk(doc)}><MessageSquareText size={16} /> Ask about this</button>
          <button className="icon-btn hover:text-alert!" onClick={() => onDelete(doc)} aria-label={`Delete ${doc.name}`}><Trash2 size={17} /></button>
        </div>
      </div>
    </li>
  );
}

export default function Documents({ library, modelProgress, onFiles, onSample, onOpenDoc, onAskDoc }) {
  const { documents, jobs, loaded } = library;
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState('');
  const [use, setUse] = useState('all');
  const [sort, setSort] = useState('newest');
  const shown = filterDocuments(documents, { query, use, sort });

  const remove = async (doc) => {
    const yes = await confirm({ title: `Delete "${doc.name}"?`, text: 'This removes the PDF from this browser and its passages from the database. Conversations about it stay.', action: 'Delete' });
    if (!yes) return;
    try {
      await library.remove(doc.id);
      toast(`Deleted ${doc.name}`);
    } catch (error) {
      toast(error.message, 'bad');
    }
  };

  return (
    <div className="page space-y-5">
      <PageHeader title="Documents" text="Switch on the PDFs that answers should use." />

      <UploadButton
        onFiles={onFiles}
        className="flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-line-strong bg-panel/50 px-6 py-8 text-center transition-colors hover:border-sky hover:bg-action/8"
      >
        <Upload size={26} className="mb-2 text-sky" />
        <span className="text-lg font-bold">Add PDFs</span>
        <span className="text-soft">Drop files anywhere on this page, or click to choose</span>
      </UploadButton>
      {modelProgress !== null && (
        <div className="panel p-4" role="status">
          <p className="mb-2">Downloading the search model, {Math.round(modelProgress * 100)}%. This happens once.</p>
          <ProgressBar value={modelProgress} label="Search model download" />
        </div>
      )}

      {documents.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-56 flex-1"><SearchField label="Search by name" value={query} onChange={setQuery} /></div>
          <Segments label="Filter" value={use} onChange={setUse} options={[['all', 'All'], ['on', 'Used for answers'], ['off', 'Not used']]} />
          <select className="field w-auto" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="name">Name</option>
            <option value="pages">Most pages</option>
          </select>
        </div>
      )}

      {jobs.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Being added">
          {jobs.map((job) => <JobCard key={job.id} job={job} onDismiss={() => library.dismissJob(job.id)} />)}
        </ul>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((doc) => <DocumentCard key={doc.id} doc={doc} onOpen={onOpenDoc} onAsk={onAskDoc} onToggle={library.toggle} onDelete={remove} />)}
      </ul>

      {loaded && !documents.length && !jobs.length && (
        <p className="text-center text-soft">No PDFs yet. <button className="link" onClick={onSample}>Try a sample PDF</button></p>
      )}
      {documents.length > 0 && !shown.length && (
        <p className="text-center text-soft">
          No document matches. <button className="link" onClick={() => { setQuery(''); setUse('all'); }}>Clear search and filter</button>
        </p>
      )}
    </div>
  );
}
