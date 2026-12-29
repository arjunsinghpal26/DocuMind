import { useRef } from 'react';
import { LoaderCircle, Search } from 'lucide-react';

export function PageHeader({ title, text, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-3xl leading-tight font-bold tracking-tight">{title}</h1>
        {text && <p className="mt-1 text-soft">{text}</p>}
      </div>
      {children}
    </header>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${checked ? 'border-action bg-action' : 'border-line-strong bg-night'}`}
    >
      <span className={`absolute top-0.75 left-0.75 size-4 rounded-full transition-transform ${checked ? 'translate-x-5 bg-white' : 'bg-soft'}`} />
    </button>
  );
}

export function SearchField({ value, onChange, label }) {
  return (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">{label}</span>
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-soft" />
      <input type="search" className="field pl-9.5" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** One choice out of a few, always visible. */
export function Segments({ label, value, options, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 overflow-x-auto rounded-lg border border-line bg-panel p-1">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`min-h-8 rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors ${value === id ? 'bg-raised text-ink' : 'text-soft hover:text-ink'}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const STATUS = {
  online: ['bg-good', 'Connected'],
  offline: ['bg-alert', 'Not reachable'],
  unset: ['bg-warn', 'Not set up'],
};

export function ConnectionStatus({ state, className = '' }) {
  if (state === 'checking')
    return <span className={`inline-flex items-center gap-2 ${className}`}><LoaderCircle size={14} className="animate-spin" /> Checking</span>;
  const [color, name] = STATUS[state];
  return <span className={`inline-flex items-center gap-2 ${className}`}><span className={`size-2 rounded-full ${color}`} /> {name}</span>;
}

/** A button that opens the file picker. */
export function UploadButton({ onFiles, className = 'btn btn-main', label, children }) {
  const input = useRef(null);
  return (
    <>
      <button type="button" className={className} onClick={() => input.current.click()} aria-label={label} title={label}>{children}</button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          onFiles([...e.target.files]);
          e.target.value = ''; // lets the same file be chosen again
        }}
      />
    </>
  );
}

export function ProgressBar({ value, label }) {
  const percent = Math.round(value * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-night">
      <div className="h-full rounded-full bg-sky transition-[width] duration-300" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Plain words for the two stages of adding a PDF. */
export function jobStatus(job) {
  if (job.error) return 'Failed';
  if (job.stage === 'Waiting') return 'Waiting for its turn';
  return `${job.stage === 'Reading' ? 'Reading the text' : 'Creating embeddings'}, ${Math.round(job.progress * 100)}%`;
}
/** Both stages as one bar: reading is short, embeddings take most of the time. */
export const jobProgress = (job) => (job.stage === 'Reading' ? job.progress * 0.2 : job.stage === 'Learning' ? 0.2 + job.progress * 0.8 : 0);
