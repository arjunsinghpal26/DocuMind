import { useState } from 'react';
import { CircleAlert, CircleCheck, Cloud, Laptop, LoaderCircle } from 'lucide-react';
import { useFeedback } from '../components/Feedback.jsx';
import { ConnectionStatus, PageHeader } from '../components/ui.jsx';
import { CHUNK_OVERLAP, CHUNK_SIZE, EMBEDDING_MODEL, GEMINI_MODELS, MIN_SCORE, TOP_K } from '../config.js';
import { testConnection } from '../lib/connection.js';

const PROVIDERS = [
  ['ollama', 'Ollama', 'Free. Runs on your computer.', Laptop],
  ['gemini', 'Gemini', 'Works on any device with an API key.', Cloud],
];

function Field({ id, label, help, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {children}
      {help && <p className="mt-1.5 text-sm text-soft">{help}</p>}
    </div>
  );
}

function GeminiFields({ form, set }) {
  return (
    <>
      <Field
        id="key"
        label="API key"
        help={<>Create one in <a className="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>. It is saved in this browser and sent only to Google. Do not save it on a shared computer.</>}
      >
        <input id="key" type="password" autoComplete="off" className="field" value={form.geminiKey} onChange={(e) => set({ geminiKey: e.target.value.trim() })} />
      </Field>
      <Field id="gemini-model" label="Model" help="Your question and the matching passages go to Google. The PDF file does not.">
        <select id="gemini-model" className="field" value={form.geminiModel} onChange={(e) => set({ geminiModel: e.target.value })}>
          {GEMINI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </Field>
    </>
  );
}

function OllamaFields({ form, set, models }) {
  const isLocalSite = ['localhost', '127.0.0.1'].includes(location.hostname);
  return (
    <>
      <Field id="url" label="Address" help="Ollama must be installed and running on this computer.">
        <input id="url" className="field" value={form.ollamaUrl} onChange={(e) => set({ ollamaUrl: e.target.value })} />
      </Field>
      <Field id="ollama-model" label="Model" help={models.length ? null : 'Test the connection to choose from your installed models.'}>
        {models.length ? (
          <select id="ollama-model" className="field" value={form.ollamaModel} onChange={(e) => set({ ollamaModel: e.target.value })}>
            {models.map((m) => <option key={m}>{m}</option>)}
          </select>
        ) : (
          <input id="ollama-model" className="field" placeholder="llama3.2:3b" value={form.ollamaModel} onChange={(e) => set({ ollamaModel: e.target.value.trim() })} />
        )}
      </Field>
      {!isLocalSite && (
        <p className="rounded-lg border border-warn/40 p-3 text-sm">
          Ollama blocks websites until you allow them. Set the environment variable{' '}
          <code className="rounded bg-night px-1 break-all">OLLAMA_ORIGINS={location.origin}</code>, restart Ollama, then allow local network access if your browser asks.
        </p>
      )}
    </>
  );
}

function Facts({ rows }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([name, value]) => (
        <div key={name} className="flex flex-wrap justify-between gap-x-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-soft">{name}</dt>
          <dd className="font-semibold break-all">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Settings({ settings, connection, onSave }) {
  const { toast } = useFeedback();
  const [form, setForm] = useState(settings);
  const [test, setTest] = useState({ state: 'idle', message: null });
  const [models, setModels] = useState([]);
  const changed = JSON.stringify(form) !== JSON.stringify(settings);

  const set = (change) => {
    setForm((now) => ({ ...now, ...change }));
    if (!('ollamaModel' in change)) setTest({ state: 'idle', message: null }); // the old result no longer applies
  };

  const run = async () => {
    setTest({ state: 'testing', message: null });
    const started = performance.now();
    try {
      const { models: found } = await testConnection(form);
      const time = Math.round(performance.now() - started);
      if (form.provider === 'ollama') {
        setModels(found);
        if (!found.includes(form.ollamaModel)) setForm((now) => ({ ...now, ollamaModel: found[0] }));
      }
      setTest({ state: 'ok', message: form.provider === 'ollama' ? `Connected in ${time} ms. Installed models: ${found.length}.` : `Connected in ${time} ms. Your key works.` });
    } catch (error) {
      setTest({ state: 'failed', message: error.message });
    }
  };

  const save = (e) => {
    e.preventDefault();
    onSave(form);
    if (!changed) connection.check();
    toast('Settings saved');
  };

  return (
    <div className="page space-y-5">
      <PageHeader title="Settings" text="Choose the AI that writes your answers." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <form className="panel space-y-5 p-5 sm:p-6" onSubmit={save}>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold">AI provider</h2>
            <ConnectionStatus state={connection.state} className="text-sm text-soft" />
          </div>
          <fieldset>
            <legend className="sr-only">AI provider</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {PROVIDERS.map(([id, name, note, Icon]) => (
                <label key={id} className="flex cursor-pointer gap-3 rounded-xl border border-line-strong p-4 transition-colors hover:border-soft has-checked:border-sky has-checked:bg-action/15 has-focus-visible:outline-2 has-focus-visible:outline-sky">
                  <input type="radio" name="provider" className="sr-only" checked={form.provider === id} onChange={() => set({ provider: id })} />
                  <Icon size={20} className="mt-0.5 shrink-0 text-sky" />
                  <span><span className="block font-bold">{name}</span><span className="block text-sm text-soft">{note}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          {form.provider === 'gemini' ? <GeminiFields form={form} set={set} /> : <OllamaFields form={form} set={set} models={models} />}

          {test.message && (
            <p className={`flex items-start gap-2 ${test.state === 'ok' ? 'text-good' : 'text-alert'}`} role="status">
              {test.state === 'ok' ? <CircleCheck size={18} className="mt-0.5 shrink-0" /> : <CircleAlert size={18} className="mt-0.5 shrink-0" />} {test.message}
            </p>
          )}
          {!changed && !test.message && connection.state === 'offline' && <p className="text-alert">{connection.message}</p>}

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button className="btn btn-main">Save settings</button>
            <button type="button" className="btn btn-plain" onClick={run} disabled={test.state === 'testing'}>
              {test.state === 'testing' && <LoaderCircle size={16} className="animate-spin" />} Test connection
            </button>
            {changed && <span className="text-sm text-warn">You have unsaved changes</span>}
          </div>
        </form>

        <div className="space-y-5">
          <section className="panel p-5 sm:p-6">
            <h2 className="text-lg font-bold">Search model</h2>
            <p className="mt-1 mb-4 text-sm text-soft">Turns text into vectors, so search can match by meaning. It runs in this browser and is separate from the AI above.</p>
            <Facts
              rows={[
                ['Model', EMBEDDING_MODEL.split('/').pop()],
                ['Vector size', 384],
                ['Vector database', 'Supabase pgvector'],
                ['Passage length', `${CHUNK_SIZE} characters`],
                ['Overlap', `${CHUNK_OVERLAP} characters`],
                ['Passages per question', TOP_K],
                ['Minimum match', MIN_SCORE],
              ]}
            />
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold">Where your data is</h2>
            <Facts rows={[['PDF files', 'This browser'], ['Conversations', 'This browser'], ['Settings and key', 'This browser'], ['Text and vectors', "The app's database"]]} />
          </section>
        </div>
      </div>
    </div>
  );
}
