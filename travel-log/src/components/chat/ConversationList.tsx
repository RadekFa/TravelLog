import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import type { Conversation } from '../../services/messagesApi';
import { conversationTitle, listTime, previewText } from '../../utils/chat';
import { loadDraft } from '../../utils/chatDrafts';
import ChatAvatar from './ChatAvatar';

interface Props {
  conversations: Conversation[];
  activeId: number | null;
  meId: number;
  emptyText: string;
}

// seznam konverzací: avatar, název, náhled poslední zprávy (nebo rozepsaného konceptu), čas a počet nepřečtených
const ConversationList: React.FC<Props> = ({ conversations, activeId, meId, emptyText }) => {
  const { t, lang } = useLanguage();

  if (conversations.length === 0) return <p className="chat-list-empty">{emptyText}</p>;

  return (
    <ul className="chat-list">
      {conversations.map((conversation) => {
        const active = conversation.id === activeId;
        const unread = conversation.unread > 0 && conversation.status === 'ACTIVE';
        const last = conversation.lastMessage;
        // koncept u otevřené konverzace je vidět v poli pro psaní
        const draft = active ? '' : loadDraft(meId, conversation.id).trim();
        return (
          <li key={conversation.id}>
            <Link to={`/messages/${conversation.id}`} className={`chat-list-item${active ? ' active' : ''}${unread ? ' unread' : ''}`}
                  aria-current={active ? 'page' : undefined}>
              <ChatAvatar conversation={conversation} size={52} />
              <span className="chat-list-text">
                <span className="chat-list-top">
                  <strong>{conversationTitle(conversation, t)}</strong>
                  {last && <time dateTime={last.createdAt}>{listTime(last.createdAt, lang)}</time>}
                </span>
                <span className="chat-list-preview">
                  {draft ? <span className="chat-list-draft">{t('messages.draft', { text: draft })}</span>
                    : last ? previewText(last, conversation, meId, t)
                    : conversation.type === 'GROUP' ? t('messages.group_created') : ''}
                </span>
              </span>
              {unread && (
                <span className="chat-list-badge" aria-label={t('messages.unread_count', { count: conversation.unread })}>
                  {conversation.unread > 99 ? '99+' : conversation.unread}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

export default ConversationList;
