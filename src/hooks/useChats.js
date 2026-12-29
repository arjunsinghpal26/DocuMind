import { useEffect, useRef, useState } from 'react';
import * as db from '../lib/db.js';
import { answerQuestion } from '../lib/rag.js';
import { ensureSession } from '../lib/supabase.js';

export function useChats({ library, settings }) {
  const [chats, setChats] = useState([]);
  const [chat, setChat] = useState(null); // the open conversation, or null for a new one
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState(null); // text while working, null when idle
  const controller = useRef(null);

  useEffect(() => {
    db.listChats()
      .then(setChats)
      .catch(() => {})
      .finally(() => setLoaded(true));
    return () => controller.current?.abort();
  }, []);

  const stop = () => controller.current?.abort();

  const open = (next) => {
    if (next && next.id === chat?.id) return; // already open, and maybe still answering
    stop();
    setChat(next);
  };

  const remove = async (id) => {
    if (chat?.id === id) open(null);
    await db.deleteChat(id);
    setChats((all) => all.filter((c) => c.id !== id));
  };

  /** `fresh` starts a new conversation instead of continuing the open one. */
  const ask = async (question, { fresh = false } = {}) => {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;

    const from = fresh ? null : chat;
    const history = from?.messages ?? [];
    const base = from ?? { id: crypto.randomUUID(), title: question.slice(0, 80) };
    let answer = { role: 'assistant', text: '' };
    const current = () => ({ ...base, updatedAt: Date.now(), messages: [...history, { role: 'user', text: question }, answer] });
    // Update the screen only while this conversation is still the open one.
    const show = () => setChat((now) => (now?.id === base.id ? current() : now));

    setStatus('Searching your documents');
    setChat(current());
    try {
      await ensureSession();
      const { store, selection } = library;
      for await (const event of answerQuestion({ question, history, store, selection, settings, signal: abort.signal })) {
        if (abort.signal.aborted) break;
        if (event.status) {
          setStatus(event.status);
          continue;
        }
        answer = {
          ...answer,
          ...(event.sources && { sources: event.sources }),
          ...(event.trace && { trace: event.trace }),
          text: answer.text + (event.text ?? ''),
        };
        show();
      }
    } catch (error) {
      if (!abort.signal.aborted) answer = { ...answer, error: error.message };
    }
    if (abort.signal.aborted) answer = { ...answer, stopped: true };
    show();

    controller.current = null;
    setStatus(null);
    const finished = current();
    setChats((all) => [finished, ...all.filter((c) => c.id !== finished.id)]);
    db.saveChat(finished).catch(() => {});
  };

  return { chats, chat, loaded, status, ask, stop, open, remove };
}
