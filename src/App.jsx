import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useFeedback } from './components/Feedback.jsx';
import { MobileNav, MobileTopBar, Sidebar } from './components/Navigation.jsx';
import ViewerPanel from './components/ViewerPanel.jsx';
import { useChats } from './hooks/useChats.js';
import { useConnection } from './hooks/useConnection.js';
import { useDocuments } from './hooks/useDocuments.js';
import { go, useRoute } from './hooks/useRoute.js';
import { useSettings } from './hooks/useSettings.js';
import { watchModel } from './lib/embeddings.js';
import Chat from './pages/Chat.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Documents from './pages/Documents.jsx';
import History from './pages/History.jsx';
import Settings from './pages/Settings.jsx';

const COLLAPSED = 'documind-sidebar-collapsed';
const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED) === 'yes';
  } catch {
    return false;
  }
};

export default function App() {
  const { toast } = useFeedback();
  const { page, id: chatId } = useRoute();
  const [settings, saveSettings] = useSettings();
  const connection = useConnection(settings);
  const library = useDocuments();
  const conversation = useChats({ library, settings });
  const [view, setView] = useState(null); // the open PDF: { docId, page, evidence }
  const [modelProgress, setModelProgress] = useState(null);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [dragging, setDragging] = useState(false);
  const scroller = useRef(null);

  useEffect(() => watchModel(setModelProgress), []);

  // A new page starts at the top, without a PDF left over from the last one.
  useEffect(() => {
    setView(null);
    scroller.current.scrollTop = 0;
  }, [page]);

  // Keep the open conversation in the address, so a refresh brings it back.
  const restored = useRef(false);
  const { chats, chat, loaded } = conversation;
  useEffect(() => {
    if (!loaded || page !== 'chat') return;
    if (!restored.current) {
      restored.current = true;
      const saved = !chat && chatId && chats.find((c) => c.id === chatId);
      if (saved) return conversation.open(saved);
    }
    history.replaceState(null, '', chat ? `#/chat/${chat.id}` : '#/chat');
  }, [loaded, page, chat?.id]);

  const collapse = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(COLLAPSED, collapsed ? 'no' : 'yes');
    } catch {
      // storage is blocked: the choice lasts until the page closes
    }
  };

  const addFiles = useCallback(
    (files) => files.length && library.addFiles(files, (doc) => toast(`${doc.name} is ready`)),
    [library.addFiles, toast],
  );
  const addSample = async () => {
    const response = await fetch('/sample-handbook.pdf');
    addFiles([new File([await response.blob()], 'Riverline handbook (sample).pdf', { type: 'application/pdf' })]);
  };

  const openDoc = (doc) => setView({ docId: doc.id, page: 1, evidence: null });
  const openSource = (source) => {
    if (!library.documents.some((d) => d.id === source.docId)) return toast(`${source.docName} was deleted, so its page cannot be shown.`, 'bad');
    setView({ docId: source.docId, page: source.page, evidence: { start: source.start, end: source.end } });
  };
  const openChat = (next) => {
    conversation.open(next);
    setView(null);
    go('chat');
  };
  const askFresh = (question) => {
    conversation.ask(question, { fresh: true });
    go('chat');
  };
  const askDoc = (doc) => {
    library.selectOnly(doc.id);
    openChat(null);
  };

  const doc = view && library.documents.find((d) => d.id === view.docId);
  const shared = { library, conversation, settings, connection, onFiles: addFiles, onSample: addSample, onOpenDoc: openDoc, onOpenChat: openChat };
  const isFileDrag = (e) => e.dataTransfer.types.includes('Files');

  return (
    <div
      className="flex h-dvh flex-col md:flex-row"
      onDragEnter={(e) => isFileDrag(e) && setDragging(true)}
      onDragOver={(e) => isFileDrag(e) && e.preventDefault()}
      onDrop={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setDragging(false);
        addFiles([...e.dataTransfer.files]);
      }}
    >
      <Sidebar
        page={page}
        collapsed={collapsed}
        onCollapse={collapse}
        onNewChat={() => openChat(null)}
        settings={settings}
        connection={connection}
        busy={library.jobs.some((j) => !j.error)}
        answering={Boolean(conversation.status)}
      />
      <MobileTopBar connection={connection} onNewChat={() => openChat(null)} />

      <main ref={scroller} className={`min-h-0 min-w-0 flex-1 ${page === 'chat' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        {page === 'dashboard' && <Dashboard {...shared} onAsk={askFresh} />}
        {page === 'documents' && <Documents {...shared} modelProgress={modelProgress} onAskDoc={askDoc} />}
        {page === 'chat' && <Chat {...shared} viewerOpen={Boolean(doc)} onOpenSource={openSource} />}
        {page === 'history' && <History {...shared} />}
        {page === 'settings' && <Settings settings={settings} connection={connection} onSave={saveSettings} />}
      </main>

      {doc && <ViewerPanel view={view} doc={doc} beside={page === 'chat'} onView={setView} onClose={() => setView(null)} />}
      <MobileNav page={page} />

      {dragging && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-night/85 p-6" onDragLeave={() => setDragging(false)}>
          <p className="pointer-events-none flex items-center gap-3 rounded-2xl border-2 border-dashed border-sky px-10 py-8 text-2xl font-bold"><Upload className="text-sky" /> Drop to add your PDFs</p>
        </div>
      )}
    </div>
  );
}
