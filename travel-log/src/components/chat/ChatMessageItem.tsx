import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Images, Reply, SmilePlus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { API_URL } from '../../config/api';
import type { ChatMessage } from '../../services/messagesApi';
import type { Person } from '../../services/socialApi';
import { countryFlag } from '../../utils/countryAssets';
import { useDismiss } from '../../utils/floating';
import { clockTime, groupReactions, myReaction, quoteText, REACTION_CODES, REACTIONS, type ReactionCode } from '../../utils/chat';
import PersonAvatar from '../PersonAvatar';

interface Props {
  message: ChatMessage;
  meId: number;
  // ostatní účastníci podle id (pro jména u citací a reakcí)
  people: Map<number, Person>;
  isGroup: boolean;
  // první a poslední zpráva bloku jednoho odesílatele (jméno, avatar, čas)
  first: boolean;
  last: boolean;
  // „Odesláno“ / „Přečteno“ pod mou poslední zprávou
  status: string | null;
  // na zprávu lze odpovědět a reagovat (aktivní konverzace, psaní není zablokované)
  canInteract: boolean;
  selected: boolean;
  highlighted: boolean;
  onSelect: (id: number | null) => void;
  onReply: (message: ChatMessage) => void;
  onReact: (message: ChatMessage, code: string | null) => void;
  onDelete: (message: ChatMessage) => void;
  onReport: (message: ChatMessage) => void;
  onOpenImages: (message: ChatMessage) => void;
  onQuoteClick: (messageId: number) => void;
  onMediaLoad: () => void;
}

// sdílená cesta ve zprávě
const TripAttachment: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const { t, lang } = useLanguage();
  if (!message.trip) {
    return message.tripUnavailable ? <p className="chat-trip unavailable">{t('messages.trip_unavailable')}</p> : null;
  }
  const trip = message.trip;
  const format = (date: string) => new Date(date).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <Link to={`/trips/${trip.id}`} className="chat-trip">
      {trip.coverUrl
        ? <img className="chat-trip-cover" src={`${API_URL}${trip.coverUrl}`} alt="" loading="lazy" />
        : <span className="chat-trip-cover placeholder"><img src={countryFlag(trip.countryCode)} alt="" /></span>}
      <span className="chat-trip-text">
        <strong><img src={countryFlag(trip.countryCode)} alt="" /> {t(`countries.${trip.countryCode}`)}</strong>
        <small>{format(trip.arrivalDate)} – {format(trip.departureDate)}</small>
        <small>@{trip.owner.username}</small>
      </span>
    </Link>
  );
};

/*
jedna zpráva konverzace: citace, album, sdílená cesta, text, reakce a akce
- akce (reagovat, odpovědět, smazat vlastní, nahlásit cizí) se ukážou při najetí myší nebo zaměření klávesnicí;
  na dotykovém displeji po klepnutí na zprávu
- smazaná zpráva zůstane jako zástupná bublina bez obsahu a bez akcí
*/
const ChatMessageItem: React.FC<Props> = ({
  message, meId, people, isGroup, first, last, status, canInteract, selected, highlighted,
  onSelect, onReply, onReact, onDelete, onReport, onOpenImages, onQuoteClick, onMediaLoad,
}) => {
  const { t, lang } = useLanguage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerButtonRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const closePicker = useCallback(() => setPickerOpen(false), []);
  useDismiss(pickerOpen, [pickerButtonRef, pickerRef], closePicker);

  const mine = message.senderId === meId;
  const sender = people.get(message.senderId);
  const nameOf = (id: number) => id === meId ? t('messages.you') : people.get(id)?.username ?? t('messages.former_member');
  const count = message.imageUrls.length;
  const reactions = groupReactions(message.reactions, meId);
  const current = myReaction(message, meId);
  // cizí zprávu jde nahlásit vždy (i nepřijatou žádost o zprávu), proto mají akce všechny nesmazané zprávy
  const hasActions = !message.deleted;

  const react = (code: ReactionCode) => {
    setPickerOpen(false);
    onSelect(null);
    onReact(message, current === code ? null : code);
  };

  // klepnutí na zprávu ukáže akce (na dotykovém displeji není najetí myší); odkazy a tlačítka uvnitř mají vlastní akci
  const onBodyClick = (e: React.MouseEvent) => {
    if (!hasActions || (e.target as HTMLElement).closest('a, button')) return;
    onSelect(selected ? null : message.id);
  };

  const classes = ['chat-message', mine && 'mine', first && 'first', last && 'last', selected && 'selected',
    highlighted && 'highlighted', message.deleted && 'deleted'].filter(Boolean).join(' ');

  return (
    <li id={`chat-message-${message.id}`} className={classes}>
      {!mine && (
        <span className="chat-message-avatar">
          {last && (sender ? <PersonAvatar person={sender} size={30} /> : <span className="chat-avatar-empty" />)}
        </span>
      )}
      <div className="chat-message-body" onClick={onBodyClick}>
        {isGroup && !mine && first && (
          <span className="chat-sender">{sender?.username ?? t('messages.former_member')}</span>
        )}
        {message.deleted ? (
          <p className="chat-bubble deleted">{t('messages.deleted')}</p>
        ) : (
          <>
            {message.replyTo && (
              <button type="button" className={`chat-quote${message.replyTo.deleted ? ' deleted' : ''}`}
                      onClick={() => onQuoteClick(message.replyTo!.id)} disabled={message.replyTo.deleted}
                      aria-label={t('messages.quote_label', { name: nameOf(message.replyTo.senderId), text: quoteText(message.replyTo, t) })}>
                <span className="chat-quote-who"><Reply size={12} aria-hidden /> {nameOf(message.replyTo.senderId)}</span>
                <span className="chat-quote-text">{quoteText(message.replyTo, t)}</span>
              </button>
            )}
            {count > 0 && (
              // album: vidět je první fotka, další naznačuje „balíček“ za ní a počet; zbytek v prohlížeči
              <button type="button" className={`chat-image${count > 1 ? ' stack' : ''}`} onClick={() => onOpenImages(message)}
                      aria-label={count > 1 ? t('messages.open_album', { count }) : t('messages.open_photo')}>
                {/* další fotky alba vykloněné za první na jednu stranu, nejvýš tři; čím dál, tím průhlednější */}
                {message.imageUrls.slice(1, 4).map((url, i) => ({ url, depth: i + 1 })).reverse().map(({ url, depth }) => (
                  <img key={url} className={`chat-stack-back depth-${depth}`} src={`${API_URL}${url}`} alt="" />
                ))}
                <img className="chat-stack-front" src={`${API_URL}${message.imageUrls[0]}`} alt="" onLoad={onMediaLoad} />
                {count > 1 && <span className="chat-album-count" aria-hidden><Images size={14} /> +{count - 1}</span>}
              </button>
            )}
            {(message.trip || message.tripUnavailable) && <TripAttachment message={message} />}
            {message.body && <p className="chat-bubble">{message.body}</p>}
            {reactions.length > 0 && (
              <div className="chat-reactions">
                {reactions.map((group) => {
                  const names = group.userIds.map(nameOf).join(', ');
                  return (
                    <button key={group.code} type="button" className={`chat-reaction${group.mine ? ' mine' : ''}`}
                            disabled={!canInteract && !group.mine} aria-pressed={group.mine}
                            onClick={() => react(group.code)} title={names}
                            aria-label={t('messages.reaction_chip', { reaction: t(`messages.reaction_${group.code}`), names })}>
                      <span aria-hidden>{REACTIONS[group.code]}</span>
                      {group.userIds.length > 1 && <span className="chat-reaction-count">{group.userIds.length}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
        {last && (
          <time className="chat-time" dateTime={message.createdAt}>
            {clockTime(message.createdAt, lang)}
            {status && <span className="chat-seen"> · {status}</span>}
          </time>
        )}
      </div>

      {hasActions && (
        <div className={`chat-actions${pickerOpen ? ' open' : ''}`} role="group" aria-label={t('messages.actions')}>
          {canInteract && (
            <>
              <button ref={pickerButtonRef} type="button" className="chat-action" onClick={() => setPickerOpen((open) => !open)}
                      aria-expanded={pickerOpen} aria-haspopup="menu" aria-label={t('messages.react')} title={t('messages.react')}>
                <SmilePlus size={17} />
              </button>
              <button type="button" className="chat-action" onClick={() => { onSelect(null); onReply(message); }}
                      aria-label={t('messages.reply')} title={t('messages.reply')}>
                <Reply size={17} />
              </button>
            </>
          )}
          {mine && (
            <button type="button" className="chat-action danger" onClick={() => { onSelect(null); onDelete(message); }}
                    aria-label={t('common.delete')} title={t('common.delete')}>
              <Trash2 size={16} />
            </button>
          )}
          {!mine && (
            <button type="button" className="chat-action danger" onClick={() => { onSelect(null); onReport(message); }}
                    aria-label={t('report.menu_MESSAGE')} title={t('report.menu_MESSAGE')}>
              <Flag size={15} />
            </button>
          )}
          {pickerOpen && (
            <div ref={pickerRef} className="chat-reaction-picker" role="menu" aria-label={t('messages.react')}>
              {REACTION_CODES.map((code) => (
                <button key={code} type="button" role="menuitemradio" aria-checked={current === code}
                        className={current === code ? 'active' : ''} onClick={() => react(code)}
                        aria-label={t(`messages.reaction_${code}`)} title={t(`messages.reaction_${code}`)}>
                  <span aria-hidden>{REACTIONS[code]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
};

export default ChatMessageItem;
