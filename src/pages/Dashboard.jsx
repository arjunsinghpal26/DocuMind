import { CircleAlert, CircleCheck, FilePlus2, FileText, LoaderCircle, MessageSquareText, Upload } from 'lucide-react';
import Composer from '../components/Composer.jsx';
import Thumbnail from '../components/Thumbnail.jsx';
import { jobProgress, jobStatus, ProgressBar, UploadButton } from '../components/ui.jsx';
import { plural, questionsIn, timeAgo } from '../lib/format.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** The newest documents as a small pile of real pages. Before the first upload: a blank page with one marked line. */
function Pile({ documents, onOpen }) {
  const tilt = ['z-30 rotate-2', 'z-20 -translate-x-16 -rotate-5 scale-94', 'z-10 translate-x-16 rotate-9 scale-90'];
  return (
    <div className="relative hidden h-64 w-80 shrink-0 lg:block">
      {documents.length ? (
        documents.slice(0, 3).map((doc, i) => (
          <button
            key={doc.id}
            onClick={() => onOpen(doc)}
            aria-label={`Open ${doc.name}`}
            className={`absolute top-3 left-1/2 -ml-22 w-44 rounded-md shadow-[0_18px_40px_rgb(0_0_0/0.55)] transition-transform duration-200 hover:-translate-y-2 ${tilt[i]}`}
          >
            <Thumbnail docId={doc.id} className="aspect-[1/1.414] rounded-md" />
          </button>
        ))
      ) : (
        <div className="absolute top-3 left-1/2 -ml-22 aspect-[1/1.414] w-44 rotate-3 space-y-2.5 rounded-md bg-white p-5 shadow-[0_18px_40px_rgb(0_0_0/0.55)]" aria-hidden="true">
          <div className="mb-4 h-3 w-2/3 rounded-xs bg-[#26324f]" />
          {[100, 92, 97, 60].map((w) => <div key={w} className="h-1.5 rounded-xs bg-[#cdd4e4]" style={{ width: `${w}%` }} />)}
          <div className="-mx-1.5 space-y-2 rounded-xs bg-marker p-1.5"><div className="h-1.5 rounded-xs bg-[#8d7a2c]" /><div className="h-1.5 w-4/5 rounded-xs bg-[#8d7a2c]" /></div>
          {[95, 88, 45].map((w) => <div key={w} className="h-1.5 rounded-xs bg-[#cdd4e4]" style={{ width: `${w}%` }} />)}
        </div>
      )}
    </div>
  );
}

function Section({ title, href, link, children }) {
  return (
    <section className="panel min-w-0 p-3">
      <div className="flex items-center justify-between px-3 pt-2 pb-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {href && <a href={href} className="link text-sm">{link}</a>}
      </div>
      {children}
    </section>
  );
}

function Activity({ jobs, documents }) {
  const recent = documents.slice(0, Math.max(0, 5 - jobs.length));
  if (!jobs.length && !recent.length) return <p className="px-3 pb-3 text-soft">When you add a PDF, you can follow each step here.</p>;
  return (
    <ul>
      {jobs.map((job) => (
        <li key={job.id} className="flex gap-3 px-3 py-2.5">
          {job.error ? <CircleAlert size={18} className="mt-0.5 shrink-0 text-alert" /> : <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin text-sky" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{job.name}</p>
            <p className={`text-sm ${job.error ? 'text-alert' : 'text-soft'}`}>{job.error ?? jobStatus(job)}</p>
            {!job.error && <div className="mt-2"><ProgressBar value={jobProgress(job)} label={`Adding ${job.name}`} /></div>}
          </div>
        </li>
      ))}
      {recent.map((doc) => (
        <li key={doc.id} className="flex gap-3 px-3 py-2.5">
          <CircleCheck size={18} className="mt-0.5 shrink-0 text-good" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{doc.name}</p>
            <p className="text-sm text-soft">
              Indexed {plural(doc.passages, 'passage')}{doc.tookMs ? ` in ${(doc.tookMs / 1000).toFixed(1)} s` : ''}
            </p>
          </div>
          <span className="shrink-0 text-sm text-soft">{timeAgo(doc.addedAt)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard({ library, conversation, connection, onFiles, onSample, onAsk, onOpenDoc, onOpenChat }) {
  const { documents, jobs, loaded, selection } = library;
  const { chats, status, stop } = conversation;
  const adding = jobs.some((j) => !j.error);
  const totals = [
    [documents.length, 'Documents'],
    [documents.reduce((sum, d) => sum + d.pages, 0), 'Pages'],
    [documents.reduce((sum, d) => sum + d.passages, 0), 'Passages'],
  ];
  const canAsk = selection.documentIds.length > 0;

  return (
    <div className="page space-y-5">
      <section className="relative flex items-center gap-8 overflow-hidden rounded-2xl border border-line bg-[radial-gradient(60rem_26rem_at_88%_-20%,rgb(139_108_240/0.26),transparent_65%),radial-gradient(46rem_24rem_at_-5%_120%,rgb(59_105_224/0.3),transparent_65%)] bg-panel px-5 py-7 sm:px-8">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{greeting()}</h1>
          <p className="mt-2 max-w-lg text-lg text-soft">
            {documents.length ? 'Ask a question and see the exact lines the answer came from.' : 'Add a PDF, ask a question, and see the exact lines the answer came from.'}
          </p>
          <div className="mt-6 max-w-xl">
            {loaded && !documents.length ? (
              <div className="flex flex-wrap gap-3">
                <UploadButton onFiles={onFiles}><FilePlus2 size={18} /> Add PDFs</UploadButton>
                <button className="btn btn-plain" onClick={onSample} disabled={adding}>Try a sample PDF</button>
              </div>
            ) : (
              <Composer
                canAsk={canAsk}
                busy={Boolean(status)}
                onAsk={onAsk}
                onStop={stop}
                onFiles={onFiles}
                placeholder={canAsk ? `Ask about ${plural(selection.documentIds.length, 'document')}` : 'Turn on a document in Documents first'}
              />
            )}
          </div>
          {connection.state === 'unset' && documents.length > 0 && (
            <p className="mt-3 text-sm text-soft">Search works now. <a className="link" href="#/settings">Connect an AI</a> to get written answers.</p>
          )}
          {connection.state === 'offline' && <p className="mt-3 text-sm text-alert">{connection.message}</p>}
        </div>
        <Pile documents={documents} onOpen={onOpenDoc} />
      </section>

      <dl className="panel grid grid-cols-3 divide-x divide-line py-5">
        {totals.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse px-4 sm:px-7">
            <dt className="text-soft">{label}</dt>
            <dd className="text-3xl font-bold tracking-tight tabular-nums">{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Recent documents" href="#/documents" link="All documents">
          {documents.length ? (
            <ul>
              {documents.slice(0, 5).map((doc) => (
                <li key={doc.id}>
                  <button className="row-link" onClick={() => onOpenDoc(doc)}>
                    <Thumbnail docId={doc.id} className="h-12 w-9 shrink-0 rounded-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{doc.name}</span>
                      <span className="block text-sm text-soft">{plural(doc.pages, 'page')}</span>
                    </span>
                    <span className="shrink-0 text-sm text-soft">{timeAgo(doc.addedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-3 px-3 pb-3 text-soft"><FileText size={18} className="shrink-0" /> Your PDFs will appear here.</p>
          )}
        </Section>

        <Section title="Recent conversations" href="#/history" link="All history">
          {chats.length ? (
            <ul>
              {chats.slice(0, 5).map((chat) => (
                <li key={chat.id}>
                  <button className="row-link min-h-17" onClick={() => onOpenChat(chat)}>
                    <MessageSquareText size={18} className="shrink-0 text-ai-text" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{chat.title}</span>
                      <span className="block text-sm text-soft">{plural(questionsIn(chat), 'question')}</span>
                    </span>
                    <span className="shrink-0 text-sm text-soft">{timeAgo(chat.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-3 px-3 pb-3 text-soft"><MessageSquareText size={18} className="shrink-0" /> Your questions will be saved here.</p>
          )}
        </Section>
      </div>

      <Section title="Processing activity">
        <Activity jobs={jobs} documents={documents} />
        {documents.length > 0 && (
          <div className="px-3 pt-1 pb-2">
            <UploadButton onFiles={onFiles} className="btn btn-plain"><Upload size={17} /> Add PDFs</UploadButton>
          </div>
        )}
      </Section>
    </div>
  );
}
