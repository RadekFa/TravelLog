import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageCirclePlus, MessagesSquare, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useMessages } from '../context/MessagesContext';
import { messagesApi, type Conversation } from '../services/messagesApi';
import { useIsDesktop } from '../utils/useMediaQuery';
import { conversationMatches } from '../utils/chat';
import ConversationList from '../components/chat/ConversationList';
import ChatThread from '../components/chat/ChatThread';
import '../styles/pagesStyles/MessagesPage.scss';

const NewChatDialog = lazy(() => import('../components/chat/NewChatDialog'));

type Tab = 'inbox' | 'requests';

/*
soukromé zprávy: seznam konverzací (Zprávy / Žádosti) a otevřená konverzace
- na počítači vedle sebe, na telefonu buď seznam, nebo konverzace přes celou obrazovku
- seznam se obnovuje podle událostí z WebSocketu (nová zpráva, přečtení, změna skupiny)
*/
const MessagesPage: React.FC = () => {
  const { id } = useParams();
  const activeId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { t } = useLanguage();
  const { subscribe, unread } = useMessages();
  const isDesktop = useIsDesktop();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('inbox');
  const [newOpen, setNewOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const reloadTimer = useRef<number | undefined>(undefined);

  const load = useCallback(() => {
    messagesApi.list(token)
      .then((data) => { setConversations(data); setFailed(false); })
      .catch(() => setFailed(true));
  }, [token]);

  useEffect(() => { load(); }, [load]);

  // více událostí po sobě = jedno obnovení seznamu
  useEffect(() => subscribe((event) => {
    if (event.type === 'TYPING') return;
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(load, 300);
  }), [subscribe, load]);
  useEffect(() => () => window.clearTimeout(reloadTimer.current), []);

  // otevřená žádost o zprávu přepne seznam na Žádosti
  const active = conversations?.find((c) => c.id === activeId);
  const activeKey = active ? `${active.id}-${active.status}` : null;
  const [tabFor, setTabFor] = useState<string | null>(null);
  if (active && activeKey !== tabFor) {
    setTabFor(activeKey);
    setTab(active.status === 'REQUEST' ? 'requests' : 'inbox');
  }

  const close = useCallback(() => navigate('/messages'), [navigate]);
  const removed = useCallback(() => {
    navigate('/messages', { replace: true });
    load();
  }, [navigate, load]);

  const inbox = conversations?.filter((c) => c.status === 'ACTIVE') ?? [];
  const requests = conversations?.filter((c) => c.status === 'REQUEST') ?? [];
  const unreadCount = inbox.filter((c) => c.unread > 0).length;
  // hledání platí pro obě záložky, filtr nepřečtených jen pro Zprávy
  const shown = (tab === 'inbox' ? inbox : requests)
    .filter((c) => tab === 'requests' || !unreadOnly || c.unread > 0)
    .filter((c) => conversationMatches(c, query, t));
  const searching = query.trim() !== '' || (tab === 'inbox' && unreadOnly);
  const showList = isDesktop || activeId === null;

  return (
    <div className={`messages-page${activeId !== null ? ' thread-open' : ''}`}>
      <div className="messages-layout">
        {showList && (
          <aside className="messages-sidebar" aria-label={t('messages.title')}>
            <header className="messages-sidebar-header">
              <h1>{t('messages.title')}</h1>
              <button type="button" className="icon-btn icon-btn-accent" onClick={() => setNewOpen(true)}
                      aria-label={t('messages.new_title')} title={t('messages.new_title')}>
                <MessageCirclePlus size={20} />
              </button>
            </header>
            <div className="segmented messages-tabs" role="tablist" aria-label={t('messages.title')}>
              {(['inbox', 'requests'] as const).map((name) => (
                <button key={name} type="button" role="tab" aria-selected={tab === name}
                        className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>
                  {t(`messages.tab_${name}`)}
                  {name === 'requests' && unread.requests > 0 && <span className="tab-badge">{unread.requests}</span>}
                </button>
              ))}
            </div>
            <div className="messages-filters">
              <label className="search-field">
                <Search size={17} />
                <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
                       placeholder={t('messages.search_placeholder')} aria-label={t('messages.search')} />
              </label>
              {tab === 'inbox' && (
                <button type="button" className={`chip messages-unread-filter${unreadOnly ? ' active' : ''}`}
                        aria-pressed={unreadOnly} onClick={() => setUnreadOnly((on) => !on)}>
                  {t('messages.filter_unread')}{unreadCount > 0 && <span className="tab-badge">{unreadCount}</span>}
                </button>
              )}
            </div>
            <div className="messages-list-scroll">
              {failed ? <p className="chat-list-empty error">{t('messages.list_failed')}</p>
                : conversations === null ? <p className="chat-list-empty">{t('social.loading')}</p>
                  : (
                    <ConversationList conversations={shown} activeId={activeId} meId={user?.id ?? 0}
                                      emptyText={searching ? t('messages.search_empty')
                                        : tab === 'inbox' ? t('messages.empty_inbox') : t('messages.empty_requests')} />
                  )}
              {tab === 'requests' && requests.length > 0 && <p className="messages-requests-hint">{t('messages.requests_hint')}</p>}
            </div>
          </aside>
        )}

        {activeId !== null ? (
          <ChatThread key={activeId} conversationId={activeId} onBack={close} onRemoved={removed} />
        ) : isDesktop && (
          <section className="chat-thread chat-placeholder">
            <span className="chat-placeholder-icon"><MessagesSquare size={36} aria-hidden /></span>
            <h2>{t('messages.placeholder_title')}</h2>
            <p>{t('messages.placeholder_text')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setNewOpen(true)}>
              <MessageCirclePlus size={18} aria-hidden /> {t('messages.new_title')}
            </button>
          </section>
        )}
      </div>

      {newOpen && (
        <Suspense fallback={null}>
          <NewChatDialog onClose={() => setNewOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export default MessagesPage;
