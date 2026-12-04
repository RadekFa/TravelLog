import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { messagesApi, type Conversation } from '../../services/messagesApi';
import { socialApi, type Person } from '../../services/socialApi';
import { useSettings } from '../../context/SettingsContext';
import { API_URL } from '../../config/api';
import { initialsAvatar } from '../../utils/avatar';
import ConfirmPopover from '../ConfirmPopover';
import PersonAvatar from '../PersonAvatar';
import ChatDialog from './ChatDialog';
import { FriendChecklist, MAX_GROUP_MEMBERS, MAX_GROUP_NAME } from './NewChatDialog';

interface Props {
  conversation: Conversation;
  onClose: () => void;
  onUpdated: (conversation: Conversation) => void;
  onLeft: () => void;
}

// nastavení skupiny: přejmenování, členové, přidání přátel a odchod
const GroupSettingsDialog: React.FC<Props> = ({ conversation, onClose, onUpdated, onLeft }) => {
  const { token, user } = useAuth();
  const { t, plural } = useLanguage();
  const { settings } = useSettings();
  const [name, setName] = useState(conversation.name ?? '');
  const [adding, setAdding] = useState(false);
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const memberIds = new Set(conversation.members.map((m) => m.person.id));
  // já + ostatní
  const free = MAX_GROUP_MEMBERS + 1 - (conversation.members.length + 1);

  useEffect(() => {
    if (!adding) return;
    let ignore = false;
    socialApi.friends(token)
      .then((data) => { if (!ignore) setFriends(data); })
      .catch(() => { if (!ignore) setFriends([]); });
    return () => { ignore = true; };
  }, [token, adding]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(t('messages.action_failed'));
    } finally {
      setBusy(false);
    }
  };

  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim() === conversation.name) return;
    void run(async () => onUpdated(await messagesApi.rename(token, conversation.id, name.trim())));
  };

  const addMembers = () => run(async () => {
    onUpdated(await messagesApi.addMembers(token, conversation.id, [...selected]));
    setSelected(new Set());
    setAdding(false);
  });

  const leave = () => run(async () => {
    await messagesApi.leave(token, conversation.id);
    onLeft();
  });

  const toggle = (id: number) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <ChatDialog title={t('messages.group_settings')} onClose={onClose} className="group-settings-dialog">
      <form className="chat-rename" onSubmit={rename}>
        <label className="field">
          <span>{t('messages.group_name')}</span>
          <span className="chat-rename-row">
            <input className="input" value={name} maxLength={MAX_GROUP_NAME} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="btn btn-secondary" disabled={busy || !name.trim() || name.trim() === conversation.name}>
              {t('messages.save')}
            </button>
          </span>
        </label>
      </form>

      <section className="chat-members">
        <h3>{plural('messages.members', conversation.members.length + 1)}</h3>
        {adding ? (
          <>
            <FriendChecklist friends={friends?.filter((f) => !memberIds.has(f.id)) ?? null} selected={selected}
                             onToggle={toggle} limitReached={selected.size >= free} />
            <div className="share-dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setAdding(false); setSelected(new Set()); }}>
                {t('messages.cancel')}
              </button>
              <button type="button" className="btn btn-primary" disabled={busy || selected.size === 0} onClick={addMembers}>
                {t('messages.add_selected')}
              </button>
            </div>
          </>
        ) : (
          <>
            <ul className="chat-picker-list">
              {user && (
                <li className="chat-picker-person static">
                  <img src={settings.profilePictureUrl ? `${API_URL}${settings.profilePictureUrl}` : initialsAvatar(user.fullName || user.username)}
                       alt="" width={38} height={38} className="chat-member-me" />
                  <span><strong>{user.username}</strong><small>{t('messages.you')}</small></span>
                </li>
              )}
              {conversation.members.map((member) => (
                <li key={member.person.id}>
                  <Link to={`/users/${member.person.id}`} className="chat-picker-person" onClick={onClose}>
                    <PersonAvatar person={member.person} size={38} />
                    <span>
                      <strong>{member.person.username}</strong>
                      {member.person.fullName && <small>{member.person.fullName}</small>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {free > 0 && (
              <button type="button" className="btn btn-secondary btn-sm chat-add-members" onClick={() => setAdding(true)}>
                <UserPlus size={16} aria-hidden /> {t('messages.add_members')}
              </button>
            )}
          </>
        )}
      </section>

      {error && <p className="share-dialog-error" role="alert">{error}</p>}

      <div className="share-dialog-actions">
        <ConfirmPopover message={t('messages.leave_confirm')} confirmLabel={t('messages.leave')} cancelLabel={t('social.no')}
                        align="start" onConfirm={leave}
                        renderTrigger={(toggleConfirm, open) => (
                          <button type="button" className="btn btn-danger share-dialog-unshare" onClick={toggleConfirm}
                                  aria-expanded={open} disabled={busy}>
                            <LogOut size={16} aria-hidden /> {t('messages.leave')}
                          </button>
                        )} />
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('messages.close')}</button>
      </div>
    </ChatDialog>
  );
};

export default GroupSettingsDialog;
