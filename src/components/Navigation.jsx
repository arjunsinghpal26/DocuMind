import { Files, History, LayoutDashboard, MessageSquareText, PanelLeftClose, PanelLeftOpen, Plus, Settings } from 'lucide-react';
import { modelLabel } from '../lib/models.js';
import { ConnectionStatus } from './ui.jsx';

const LINKS = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['documents', 'Documents', Files],
  ['chat', 'AI Chat', MessageSquareText],
  ['history', 'History', History],
  ['settings', 'Settings', Settings],
];

export function Brand({ compact }) {
  return (
    <a href="#/dashboard" className="flex min-w-0 items-center gap-2.5" aria-label="DocuMind dashboard">
      <img src="/favicon.svg" alt="" className="size-8 shrink-0" />
      {!compact && <span className="text-xl font-bold tracking-tight">DocuMind</span>}
    </a>
  );
}

export function Sidebar({ page, collapsed, onCollapse, onNewChat, settings, connection, busy, answering }) {
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside className={`hidden shrink-0 flex-col border-r border-line bg-rail transition-[width] duration-200 md:flex ${collapsed ? 'w-18' : 'w-60'}`}>
      <div className={`flex h-16 items-center px-4 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <Brand compact={collapsed} />
        {!collapsed && <button className="icon-btn -mr-2" onClick={onCollapse} aria-label="Collapse sidebar"><Toggle size={18} /></button>}
      </div>

      <div className="px-3 pt-1 pb-4">
        <button className="btn btn-plain w-full px-0" onClick={onNewChat} aria-label="New chat" title={collapsed ? 'New chat' : undefined}>
          <Plus size={18} /> {!collapsed && 'New chat'}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Main">
        {LINKS.map(([id, label, Icon]) => {
          const active = page === id;
          const working = (id === 'documents' && busy) || (id === 'chat' && answering);
          return (
            <a
              key={id}
              href={`#/${id}`}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? label : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 font-semibold transition-colors ${collapsed ? 'justify-center' : ''} ${active ? 'bg-action/22 text-ink' : 'text-soft hover:bg-raised hover:text-ink'}`}
            >
              <Icon size={19} className={`shrink-0 ${active ? 'text-sky' : ''}`} />
              <span className={collapsed ? 'sr-only' : 'flex-1'}>{label}</span>
              {working && !collapsed && <span className={`size-2 animate-pulse rounded-full ${id === 'chat' ? 'bg-ai-text' : 'bg-sky'}`} title="Working" />}
            </a>
          );
        })}
      </nav>

      <div className="p-3">
        {collapsed ? (
          <button className="icon-btn mx-auto flex" onClick={onCollapse} aria-label="Expand sidebar"><Toggle size={18} /></button>
        ) : (
          <a href="#/settings" className="block rounded-lg border border-line bg-panel p-3 text-sm transition-colors hover:border-line-strong">
            <span className="block truncate font-semibold">{connection.state === 'unset' ? 'No AI connected' : modelLabel(settings)}</span>
            <ConnectionStatus state={connection.state} className="mt-1 text-soft" />
          </a>
        )}
      </div>
    </aside>
  );
}

export function MobileTopBar({ connection, onNewChat }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-rail px-4 md:hidden">
      <Brand />
      <div className="flex items-center gap-2 text-sm text-soft">
        <a href="#/settings" aria-label="AI connection"><ConnectionStatus state={connection.state} /></a>
        <button className="icon-btn" onClick={onNewChat} aria-label="Start a new chat"><Plus size={20} /></button>
      </div>
    </header>
  );
}

export function MobileNav({ page }) {
  return (
    <nav className="grid shrink-0 grid-cols-5 border-t border-line bg-rail pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
      {LINKS.map(([id, label, Icon]) => (
        <a
          key={id}
          href={`#/${id}`}
          aria-current={page === id ? 'page' : undefined}
          className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${page === id ? 'text-ink' : 'text-soft'}`}
        >
          <span className={`rounded-full px-3.5 py-0.5 transition-colors ${page === id ? 'bg-action/30 text-sky' : ''}`}><Icon size={19} /></span>
          {label}
        </a>
      ))}
    </nav>
  );
}
