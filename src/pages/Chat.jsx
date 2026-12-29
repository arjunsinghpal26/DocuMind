import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Files, MessagesSquare, Plus, Sparkles } from 'lucide-react';
import Answer from '../components/Answer.jsx';
import Composer from '../components/Composer.jsx';
import { ConnectionStatus } from '../components/ui.jsx';
import { timeAgo } from '../lib/format.js';
import { isModelReady, modelLabel } from '../lib/models.js';
import { suggestQuestions } from '../lib/rag.js';
import { ensureSession } from '../lib/supabase.js';

/** Choose which documents to search, without leaving the chat. */
function DocumentPicker({ library }) {
  const box = useRef(null);
  const { documents, selection } = library;
  useEffect(() => {
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current?.contains(e.target))) box.current.open = false;
    };
    addEventListener('pointerdown', close);
    addEventListener('keydown', close);
    return () => {
      removeEventListener('pointerdown', close);
      removeEventListener('keydown', close);
    };
  }, []);
  if (!documents.length) return null;
  return (
    <details ref={box} className="group relative">
      <summary className="chip"><Files size={15} /> <span>{selection.documentIds.length} of {documents.length}<span className="sr-only sm:not-sr-only"> documents</span></span> <ChevronDown size={14} className="transition-transform group-open:rotate-180" /></summary>
      <ul className="absolute right-0 z-40 mt-2 max-h-80 w-72 animate-enter overflow-y-auto rounded-xl border border-line-strong bg-raised p-1.5 shadow-lift">
        {documents.map((doc) => (
          <li key={doc.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-line">
              <input type="checkbox" className="size-4 shrink-0 accent-action" checked={doc.selected} onChange={() => library.toggle(doc)} />
              <span className="min-w-0 flex-1 truncate" title={doc.name}>{doc.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Start({ library, settings, onAsk, onSample }) {
  const [state, setState] = useState({ questions: [], loading: false, error: null });
  const ready = isModelReady(settings);
  const empty = !library.documents.length;
  const adding = library.jobs.some((j) => !j.error);

  const suggest = async () => {
    setState({ questions: [], loading: true, error: null });
    try {
      await ensureSession();
      const { store, selection } = library;
      setState({ questions: await suggestQuestions({ store, selection, settings }), loading: false, error: null });
    } catch (error) {
      setState({ questions: [], loading: false, error: error.message });
    }
  };

  return (
    <div className="m-auto w-full max-w-xl py-8">
      <h2 className="text-3xl leading-tight font-bold tracking-tight">{empty ? 'Add a PDF to start' : 'What do you want to know?'}</h2>
      <p className="mt-2 text-lg text-soft">
        {empty
          ? 'Every answer shows the page it came from, with the exact lines marked.'
          : ready
            ? 'Answers come only from your documents, with a link to every source.'
            : 'You can search now. Connect an AI to get written answers as well.'}
      </p>
      <div className="mt-6">
        {empty && <button className="btn btn-main" onClick={onSample} disabled={adding}>{adding ? 'Adding your PDF…' : 'Try a sample PDF'}</button>}
        {!empty && !ready && <a className="btn btn-main" href="#/settings">Set up Ollama or Gemini</a>}
        {!empty && ready && (
          <button className="btn btn-plain" onClick={suggest} disabled={state.loading || !library.selection.documentIds.length}>
            <Sparkles size={17} className={`text-ai-text ${state.loading ? 'animate-pulse' : ''}`} /> {state.loading ? 'Reading your documents…' : 'Suggest questions'}
          </button>
        )}
      </div>
      {state.error && <p className="mt-3 text-alert" role="alert">{state.error}</p>}
      <ul className="mt-4 space-y-2">
        {state.questions.map((q) => (
          <li key={q}>
            <button className="panel w-full animate-enter px-4 py-3 text-left transition-colors hover:border-sky" onClick={() => onAsk(q)}>{q}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ConversationList({ conversation, onOpenChat }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-rail/60 xl:flex" aria-label="Conversations">
      <div className="flex h-14 items-center justify-between border-b border-line pr-2 pl-4">
        <h2 className="font-bold">Conversations</h2>
        <button className="icon-btn" onClick={() => onOpenChat(null)} aria-label="New conversation"><Plus size={18} /></button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {conversation.chats.map((chat) => {
          const active = chat.id === conversation.chat?.id;
          return (
            <li key={chat.id}>
              <button className={`w-full rounded-lg px-3 py-2 text-left transition-colors ${active ? 'bg-raised' : 'hover:bg-raised/60'}`} aria-current={active || undefined} onClick={() => onOpenChat(chat)}>
                <span className="block truncate" title={chat.title}>{chat.title}</span>
                <span className="block text-sm text-soft">{timeAgo(chat.updatedAt)}</span>
              </button>
            </li>
          );
        })}
        {!conversation.chats.length && <li className="px-3 py-2 text-sm text-soft">Your questions will be saved here.</li>}
      </ul>
    </aside>
  );
}

export default function Chat({ library, conversation, settings, connection, viewerOpen, onFiles, onSample, onOpenSource, onOpenChat }) {
  const { chat, status, ask, stop } = conversation;
  const messages = chat?.messages ?? [];
  const end = useRef(null);
  const [listOpen, setListOpen] = useState(true);
  const canAsk = library.selection.documentIds.length > 0;
  const documentIds = new Set(library.documents.map((d) => d.id));

  // Follow the answer while it is written, unless the reader has scrolled up.
  const following = useRef(true);
  const onScroll = (e) => {
    const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
    following.current = scrollHeight - scrollTop - clientHeight < 80;
  };
  useEffect(() => {
    following.current = true; // a new question or another conversation starts at the end
  }, [chat?.id, messages.length]);
  useEffect(() => {
    if (following.current) end.current?.scrollIntoView({ block: 'end' });
  }, [chat, status]);

  let placeholder = 'Ask about your documents';
  if (!library.documents.length) placeholder = 'Add a PDF first';
  else if (!canAsk) placeholder = 'Choose at least one document above';

  return (
    <div className="flex h-full min-h-0">
      {listOpen && !viewerOpen && <ConversationList conversation={conversation} onOpenChat={onOpenChat} />}
      <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat">
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-line px-3 py-2 md:px-4">
          {!viewerOpen && (
            <button className="icon-btn hidden xl:inline-flex" onClick={() => setListOpen(!listOpen)} aria-label="Show or hide conversations" aria-pressed={listOpen}><MessagesSquare size={18} /></button>
          )}
          <h1 className="min-w-0 flex-1 truncate font-bold">{chat?.title ?? 'New conversation'}</h1>
          <DocumentPicker library={library} />
          <a href="#/settings" className="chip" title={connection.message ?? 'Change the AI in Settings'}>
            {connection.state === 'unset' ? 'Search only' : <><ConnectionStatus state={connection.state} className="sr-only" /><span className={`size-2 rounded-full ${{ online: 'bg-good', offline: 'bg-alert' }[connection.state] ?? 'animate-pulse bg-warn'}`} />{settings.provider === 'ollama' ? 'Ollama' : 'Gemini'}<span className="hidden max-w-44 truncate text-soft sm:inline">{settings.provider === 'ollama' ? settings.ollamaModel : settings.geminiModel}</span></>}
          </a>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto" onScroll={onScroll}>
          <div className="mx-auto flex min-h-full max-w-3xl flex-col px-4 py-6">
            {!messages.length && library.loaded && <Start library={library} settings={settings} onAsk={ask} onSample={onSample} />}
            <ol className="space-y-5">
              {messages.map((message, i) => (
                <li key={i} className={message.role === 'user' ? 'flex justify-end' : ''}>
                  {message.role === 'user' ? (
                    <p className="max-w-[85%] animate-enter rounded-2xl rounded-br-md bg-action px-4 py-2.5 break-words whitespace-pre-wrap text-white">{message.text}</p>
                  ) : (
                    <Answer message={message} status={i === messages.length - 1 ? status : null} documentIds={documentIds} onOpenSource={onOpenSource} />
                  )}
                </li>
              ))}
            </ol>
            <div ref={end} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-3xl px-4 pt-1 pb-4">
          <Composer canAsk={canAsk} busy={Boolean(status)} onAsk={ask} onStop={stop} onFiles={onFiles} placeholder={placeholder} />
          <p className="mt-2 px-2 text-center text-sm text-soft">
            {isModelReady(settings) ? `Answers by ${modelLabel(settings)}. Check the sources.` : 'Search only. No AI is connected.'}
          </p>
        </div>
      </section>
    </div>
  );
}
