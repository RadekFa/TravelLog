import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageCirclePlus, MessagesSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useMessages } from '../context/MessagesContext';
import { messagesApi, type Conversation } from '../services/messagesApi';
import { useIsDesktop } from '../utils/useMediaQuery';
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
  const shown = tab === 'inbox' ? inbox : requests;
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
            <div className="messages-list-scroll">
              {failed ? <p className="chat-list-empty error">{t('messages.list_failed')}</p>
                : conversations === null ? <p className="chat-list-empty">{t('social.loading')}</p>
                  : (
                    <ConversationList conversations={shown} activeId={activeId} meId={user?.id ?? 0}
                                      emptyText={tab === 'inbox' ? t('messages.empty_inbox') : t('messages.empty_requests')} />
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
