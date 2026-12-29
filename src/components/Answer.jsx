import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { Check, ChevronDown, Copy, FileSearch, Route } from 'lucide-react';
import { linkCitations } from '../lib/citations.js';

/** One retrieved passage. Closed: a preview. Open: the full text and a way to see it in the PDF. */
function Source({ source, number, available, onOpen }) {
  const score = source.score === null ? null : Math.max(0, source.score);
  return (
    <li>
      <details className="group rounded-lg border border-line bg-night/50 transition-colors open:border-line-strong hover:border-line-strong">
        <summary className="flex items-start gap-3 rounded-lg p-3">
          <span className="cite mt-0.5 hover:bg-marker">{number}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-3 text-sm">
              <span className="shrink-0 font-semibold">Page {source.page}</span>
              <span className="min-w-0 flex-1 truncate text-soft">{source.docName}</span>
              {score !== null && <span className="shrink-0 text-soft tabular-nums" title="How close the meaning is to the question, from 0 to 1">Match {score.toFixed(2)}</span>}
            </span>
            <span className="mt-1 line-clamp-2 text-sm text-soft group-open:hidden">{source.text}</span>
          </span>
          <ChevronDown size={16} className="mt-0.5 shrink-0 text-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-3 pb-3 pl-12">
          <p className="text-sm leading-relaxed">{source.text}</p>
          <button className="btn btn-plain mt-3 min-h-9 px-3 text-sm" onClick={() => onOpen(source)} disabled={!available}>
            <FileSearch size={16} /> {available ? 'Show in PDF' : 'PDF was deleted'}
          </button>
        </div>
      </details>
    </li>
  );
}

/** Shows the RAG steps behind an answer. Useful for debugging and for demos. */
function Trace({ trace, sources }) {
  const box = useRef(null);
  useEffect(() => box.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), []);
  const rows = [
    ['Searched for', trace.query],
    ['Passages checked', trace.searched],
    ['Method', trace.mode === 'overview' ? 'Whole document, evenly sampled' : 'Hybrid: meaning and keywords'],
    trace.best !== null && ['Best meaning score', trace.best.toFixed(2)],
    ['Search time', `${trace.searchMs} ms`],
    trace.stopped && ['Result', 'Score too low, so the AI was not asked'],
    trace.model && ['Answer written by', trace.model],
    trace.totalMs && ['Total time', `${(trace.totalMs / 1000).toFixed(1)} s`],
  ].filter(Boolean);
  return (
    <div ref={box} className="animate-enter scroll-my-4 rounded-lg border border-line bg-night/50 p-4 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-soft">{name}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {trace.mode === 'hybrid' && sources.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="text-soft">
              <tr>{['Source', 'Score', 'Meaning rank', 'Keyword rank'].map((h) => <th key={h} className="py-1 pr-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody>
              {sources.map((s, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1">{i + 1}</td><td>{s.score.toFixed(2)}</td><td>{s.vectorRank}</td><td>{s.keywordRank ?? 'none'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // the browser refused: the text can still be selected by hand
    }
  };
  return <button className="answer-tool" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy'}</button>;
}

export default function Answer({ message, status, documentIds, onOpenSource }) {
  const { text, sources = [], trace, error, stopped } = message;
  const working = Boolean(status);
  const { markdown, used } = linkCitations(text, sources.length);
  const [showAll, setShowAll] = useState(false);
  const [showTrace, setShowTrace] = useState(false);
  const passagesOnly = !text && !error && !working && !stopped && sources.length > 0;

  // Show what the answer cites. The other passages stay one click away.
  const numbered = sources.map((source, i) => ({ source, number: i + 1 }));
  const cited = numbered.filter(({ number }) => used.has(number));
  const visible = showAll || passagesOnly ? numbered : cited;

  return (
    <div className="flex animate-enter gap-3">
      <img src="/favicon.svg" alt="DocuMind" className="mt-1 hidden size-7 shrink-0 sm:block" />
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-panel px-4 py-3.5 shadow-lift sm:px-5">
        {text && (
          <div className={`answer ${working ? 'answer-live' : ''}`}>
            <Markdown
              // A PDF could trick the model into adding an image or link that leaks data, so both are blocked.
              disallowedElements={['img']}
              components={{
                a: ({ href, children }) => {
                  const number = Number(/^#source-(\d+)$/.exec(href ?? '')?.[1]);
                  if (!number) return <span>{children}</span>;
                  const source = sources[number - 1];
                  return (
                    <button className="cite" onClick={() => onOpenSource(source)} title={`${source.docName}, page ${source.page}`} aria-label={`Open source ${number}: ${source.docName}, page ${source.page}`}>
                      {number}
                    </button>
                  );
                },
              }}
            >
              {markdown}
            </Markdown>
          </div>
        )}
        {working && !text && (
          <p className="flex items-center gap-3 text-ai-text" role="status">
            <span className="flex gap-1" aria-hidden="true">
              {[0, 150, 300].map((delay) => <span key={delay} className="size-1.5 animate-bounce rounded-full bg-ai-text" style={{ animationDelay: `${delay}ms` }} />)}
            </span>
            {status}
          </p>
        )}
        {passagesOnly && (
          <p>These passages match your question best. To get a written answer, <a className="link" href="#/settings">set up Ollama or Gemini</a>.</p>
        )}
        {error && <p className="text-alert" role="alert">{error}</p>}
        {stopped && <p className={`text-sm text-soft ${text ? 'mt-3' : ''}`}>You stopped this answer.</p>}

        {!working && visible.length > 0 && (
          <ul className="mt-4 space-y-2">
            {visible.map(({ source, number }) => (
              <Source key={number} source={source} number={number} available={documentIds.has(source.docId)} onOpen={onOpenSource} />
            ))}
          </ul>
        )}

        {!working && (text || trace) && (
          <div className="mt-3 -mb-1 flex flex-wrap gap-1 border-t border-line pt-2">
            {text && <CopyButton text={text} />}
            {!passagesOnly && sources.length > cited.length && (
              <button className="answer-tool" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
                <FileSearch size={15} /> {showAll ? 'Only cited passages' : `All ${sources.length} passages`}
              </button>
            )}
            {trace && (
              <button className="answer-tool" onClick={() => setShowTrace(!showTrace)} aria-expanded={showTrace}>
                <Route size={15} /> How this was found
              </button>
            )}
          </div>
        )}
        {showTrace && trace && <div className="mt-2 mb-1"><Trace trace={trace} sources={sources} /></div>}
      </div>
    </div>
  );
}
