import { useState } from 'react';
import { MessageSquareText, Plus, Trash2 } from 'lucide-react';
import { useFeedback } from '../components/Feedback.jsx';
import { PageHeader, SearchField, Segments } from '../components/ui.jsx';
import { daysAgo, filterChats, plural, questionsIn, timeAgo } from '../lib/format.js';

const PERIODS = [['all', 'Any time'], ['1', 'Today'], ['7', '7 days'], ['30', '30 days']];

function groupName(time) {
  const days = daysAgo(time);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'Earlier this week';
  return new Date(time).toLocaleDateString('en', { month: 'long', year: 'numeric' });
}

/** The start of the last answer, without citation marks. */
const preview = (chat) => {
  const last = chat.messages.at(-1);
  if (last.error) return last.error;
  if (last.text) return last.text.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s?\[\d+(\s*,\s*\d+)*\]/g, '').replace(/[*#`_]/g, '');
  return last.sources?.length ? `${plural(last.sources.length, 'passage')} found` : 'Stopped';
};

export default function History({ library, conversation, onOpenChat }) {
  const { chats, loaded } = conversation;
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('all');
  const [docId, setDocId] = useState('');

  const shown = filterChats(chats, { query, docId, days: period === 'all' ? Infinity : Number(period) });
  const groups = Object.groupBy ? Object.groupBy(shown, (c) => groupName(c.updatedAt)) : { Conversations: shown };
  const week = filterChats(chats, { days: 7 });
  const weekQuestions = week.reduce((sum, c) => sum + questionsIn(c), 0);

  const remove = async (chat) => {
    if (!(await confirm({ title: 'Delete this conversation?', text: `"${chat.title}" will be removed from this browser.`, action: 'Delete' }))) return;
    await conversation.remove(chat.id);
    toast('Conversation deleted');
  };

  return (
    <div className="page space-y-5">
      <PageHeader
        title="History"
        text={week.length ? `${plural(week.length, 'conversation')} active in the last 7 days, with ${plural(weekQuestions, 'question')}.` : 'Your conversations are saved in this browser.'}
      >
        <button className="btn btn-main" onClick={() => onOpenChat(null)}><Plus size={18} /> New conversation</button>
      </PageHeader>

      {chats.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-56 flex-1"><SearchField label="Search questions and answers" value={query} onChange={setQuery} /></div>
          <Segments label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          {library.documents.length > 0 && (
            <select className="field w-auto max-w-56" aria-label="Document" value={docId} onChange={(e) => setDocId(e.target.value)}>
              <option value="">Any document</option>
              {library.documents.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
        </div>
      )}

      {Object.entries(groups).map(([name, items]) => items.length > 0 && (
        <section key={name}>
          <h2 className="mb-2 px-1 font-bold text-soft">{name}</h2>
          <ul className="panel divide-y divide-line overflow-hidden">
            {items.map((chat) => (
              <li key={chat.id} className="flex items-center pr-2 transition-colors hover:bg-raised/60">
                <button className="flex min-w-0 flex-1 items-start gap-4 py-4 pl-4 text-left" onClick={() => onOpenChat(chat)}>
                  <MessageSquareText size={19} className="mt-0.5 shrink-0 text-ai-text" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{chat.title}</span>
                    <span className="line-clamp-1 text-soft">{preview(chat)}</span>
                    <span className="mt-1 block text-sm text-soft">{plural(questionsIn(chat), 'question')}, {timeAgo(chat.updatedAt)}</span>
                  </span>
                </button>
                <button className="icon-btn hover:text-alert!" aria-label={`Delete conversation: ${chat.title}`} onClick={() => remove(chat)}><Trash2 size={17} /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {loaded && !chats.length && (
        <div className="panel px-6 py-12 text-center">
          <p className="text-lg font-bold">No conversations yet</p>
          <p className="mt-1 text-soft">Ask your first question and it will be saved here.</p>
        </div>
      )}
      {chats.length > 0 && !shown.length && (
        <p className="py-8 text-center text-soft">
          No conversation matches. <button className="link" onClick={() => { setQuery(''); setPeriod('all'); setDocId(''); }}>Clear search and filters</button>
        </p>
      )}
    </div>
  );
}
