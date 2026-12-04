import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Search, Users, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { messagesApi } from '../../services/messagesApi';
import { socialApi, type Person } from '../../services/socialApi';
import { personName } from '../../utils/chat';
import PersonAvatar from '../PersonAvatar';
import ChatDialog from './ChatDialog';

export const MAX_GROUP_MEMBERS = 20;
export const MAX_GROUP_NAME = 60;

const matches = (person: Person, query: string) => {
  const q = query.trim().toLowerCase();
  return !q || person.username.toLowerCase().includes(q) || (person.fullName ?? '').toLowerCase().includes(q);
};

// zaškrtávací seznam přátel (výběr členů skupiny)
export const FriendChecklist: React.FC<{
  friends: Person[] | null;
  selected: Set<number>;
  onToggle: (id: number) => void;
  limitReached: boolean;
}> = ({ friends, selected, onToggle, limitReached }) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const shown = (friends ?? []).filter((friend) => matches(friend, query));
  return (
    <div className="chat-picker">
      <label className="search-field">
        <Search size={17} aria-hidden />
        <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
               placeholder={t('messages.search_friends')} aria-label={t('messages.search_friends')} />
      </label>
      {friends === null ? <p className="chat-picker-empty">{t('social.loading')}</p>
        : shown.length === 0 ? <p className="chat-picker-empty">{friends.length === 0 ? t('messages.no_friends') : t('messages.no_match')}</p>
          : (
            <ul className="chat-picker-list">
              {shown.map((friend) => {
                const checked = selected.has(friend.id);
                return (
                  <li key={friend.id}>
                    <label className={`chat-picker-person${checked ? ' selected' : ''}`}>
                      <input type="checkbox" checked={checked} disabled={!checked && limitReached}
                             onChange={() => onToggle(friend.id)} />
                      <PersonAvatar person={friend} size={38} />
                      <span><strong>{friend.username}</strong>{friend.fullName && <small>{friend.fullName}</small>}</span>
                      <span className="chat-picker-check" aria-hidden>{checked && <Check size={14} strokeWidth={3} />}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
    </div>
  );
};

/*
nová konverzace:
- osobní: přátelé hned, ostatní cestovatelé (vyhledaní podle jména) dostanou žádost o zprávu
- skupina: název a aspoň dva přátelé
*/
const NewChatDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { token } = useAuth();
  const { t, plural } = useLanguage();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'direct' | 'group'>('direct');
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [query, setQuery] = useState('');
  const [others, setOthers] = useState<Person[]>([]);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    socialApi.friends(token)
      .then((data) => { if (!ignore) setFriends(data); })
      .catch(() => { if (!ignore) setFriends([]); });
    return () => { ignore = true; };
  }, [token]);

  // ostatní cestovatelé podle hledaného textu (s krátkou prodlevou při psaní)
  const trimmed = query.trim();
  useEffect(() => {
    if (mode !== 'direct' || trimmed.length < 2) return;
    let ignore = false;
    const timer = window.setTimeout(() => {
      socialApi.search(token, trimmed)
        .then((data) => { if (!ignore) setOthers(data); })
        .catch(() => { if (!ignore) setOthers([]); });
    }, 300);
    return () => { ignore = true; window.clearTimeout(timer); };
  }, [token, trimmed, mode]);

  const friendIds = useMemo(() => new Set((friends ?? []).map((f) => f.id)), [friends]);
  const shownFriends = (friends ?? []).filter((friend) => matches(friend, query));
  const shownOthers = trimmed.length < 2 ? []
    : others.filter((person) => !friendIds.has(person.id) && person.relation !== 'BLOCKED');

  const openDirect = async (person: Person) => {
    setBusy(true);
    setError('');
    try {
      const conversation = await messagesApi.openDirect(token, person.id);
      onClose();
      navigate(`/messages/${conversation.id}`);
    } catch {
      setError(t('messages.open_failed'));
      setBusy(false);
    }
  };

  const toggle = (id: number) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const canCreate = name.trim().length > 0 && selected.size >= 2 && selected.size <= MAX_GROUP_MEMBERS && !busy;
  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    setBusy(true);
    setError('');
    try {
      const conversation = await messagesApi.createGroup(token, name.trim(), [...selected]);
      onClose();
      navigate(`/messages/${conversation.id}`);
    } catch {
      setError(t('messages.group_failed'));
      setBusy(false);
    }
  };

  const personRow = (person: Person, request: boolean) => (
    <li key={person.id}>
      <button type="button" className="chat-picker-person" onClick={() => openDirect(person)} disabled={busy}>
        <PersonAvatar person={person} size={38} />
        <span>
          <strong>{person.username}</strong>
          <small>{request ? t('messages.will_be_request') : person.fullName ?? personName(person)}</small>
        </span>
      </button>
    </li>
  );

  return (
    <ChatDialog title={t('messages.new_title')} onClose={onClose} className="new-chat-dialog">
      <div className="segmented chat-mode" role="group" aria-label={t('messages.new_title')}>
        <button type="button" className={mode === 'direct' ? 'active' : ''} aria-pressed={mode === 'direct'} onClick={() => setMode('direct')}>
          <UserRound size={15} aria-hidden /> {t('messages.mode_direct')}
        </button>
        <button type="button" className={mode === 'group' ? 'active' : ''} aria-pressed={mode === 'group'} onClick={() => setMode('group')}>
          <Users size={15} aria-hidden /> {t('messages.mode_group')}
        </button>
      </div>

      {mode === 'direct' ? (
        <div className="chat-picker">
          <label className="search-field">
            <Search size={17} aria-hidden />
            <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus
                   placeholder={t('messages.search_people')} aria-label={t('messages.search_people')} />
          </label>
          {friends === null ? <p className="chat-picker-empty">{t('social.loading')}</p> : (
            <>
              {shownFriends.length > 0 && (
                <>
                  <h3 className="chat-picker-heading">{t('messages.friends_heading')}</h3>
                  <ul className="chat-picker-list">{shownFriends.map((friend) => personRow(friend, false))}</ul>
                </>
              )}
              {shownOthers.length > 0 && (
                <>
                  <h3 className="chat-picker-heading">{t('messages.others_heading')}</h3>
                  <ul className="chat-picker-list">{shownOthers.map((person) => personRow(person, true))}</ul>
                </>
              )}
              {shownFriends.length === 0 && shownOthers.length === 0 && (
                <p className="chat-picker-empty">{trimmed ? t('messages.no_match') : t('messages.no_friends_direct')}</p>
              )}
            </>
          )}
        </div>
      ) : (
        <form className="chat-group-form" onSubmit={createGroup}>
          <label className="field">
            <span>{t('messages.group_name')}</span>
            <input className="input" value={name} maxLength={MAX_GROUP_NAME} onChange={(e) => setName(e.target.value)}
                   placeholder={t('messages.group_name_placeholder')} autoFocus />
          </label>
          <p className="chat-picker-hint">
            {selected.size < 2 ? t('messages.group_min') : plural('messages.group_selected', selected.size)}
          </p>
          <FriendChecklist friends={friends} selected={selected} onToggle={toggle} limitReached={selected.size >= MAX_GROUP_MEMBERS} />
          <div className="share-dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('messages.cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={!canCreate}>{t('messages.create_group')}</button>
          </div>
        </form>
      )}
      {error && <p className="share-dialog-error" role="alert">{error}</p>}
    </ChatDialog>
  );
};

export default NewChatDialog;
