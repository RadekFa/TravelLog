import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ImagePlus, Images, MapPinned, SendHorizontal, Settings2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMessages } from '../../context/MessagesContext';
import { useTrips } from '../../context/TripContext';
import { useAlertToast } from '../../context/AlertToastContext';
import type { TripPhoto } from '../../context/TripContext';
import { API_URL } from '../../config/api';
import { messagesApi, type ChatMessage, type Conversation } from '../../services/messagesApi';
import type { Person } from '../../services/socialApi';
import { countryFlag } from '../../utils/countryAssets';
import { prepareImageForUpload, UnsupportedImageError } from '../../utils/image';
import { useDismiss } from '../../utils/floating';
import { clockTime, conversationTitle, dayLabel, directPartner, groupByDay, lastSeenState, mergeMessages } from '../../utils/chat';
import PersonAvatar from '../PersonAvatar';
import ChatAvatar from './ChatAvatar';

const PhotoLightbox = lazy(() => import('../PhotoLightbox'));
const GroupSettingsDialog = lazy(() => import('./GroupSettingsDialog'));

const MAX_LENGTH = 2000;
// nejvýš tolik obrázků v jedné zprávě (stejně jako na serveru)
export const MAX_IMAGES = 10;
// výčet formátů místo image/*: Android pak nabídne i procházení složek, ne jen galerii
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp';
const isImage = (file: File) => file.type.startsWith('image/');
// „píše…“ se posílá nejvýš jednou za pár sekund a u druhých zmizí, když další nepřijde
const TYPING_SEND_MS = 3000;
const TYPING_SHOW_MS = 5000;
// zprávy jednoho odesílatele těsně po sobě tvoří jeden blok (avatar a čas jen jednou)
const RUN_GAP_MS = 5 * 60_000;
// pod touto vzdáleností od konce se okno při nové zprávě posune dolů
const STICK_PX = 120;

interface Props {
  conversationId: number;
  onBack: () => void;
  // konverzace zanikla nebo jsem z ní odešel(la)
  onRemoved: () => void;
}

const sameRun = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
  !!a && !!b && a.senderId === b.senderId
  && Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < RUN_GAP_MS;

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
otevřená konverzace: zprávy po dnech, dočítání starších, „píše…“, „přečteno“, žádost o zprávu
a pole pro psaní s přílohou (fotka nebo vlastní cesta)
*/
const ChatThread: React.FC<Props> = ({ conversationId, onBack, onRemoved }) => {
  const { token, user } = useAuth();
  const { t, lang } = useLanguage();
  const { subscribe, sendTyping, connected } = useMessages();
  const { trips } = useTrips();
  const { showAlert } = useAlertToast();
  const meId = user?.id ?? 0;

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [failed, setFailed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typing, setTyping] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [images, setImages] = useState<{ id: number; blob: Blob; url: string }[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tripId, setTripId] = useState<number | null>(null);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  // otevřené album v prohlížeči fotek: zpráva a index fotky
  const [lightbox, setLightbox] = useState<{ messageId: number; index: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tripButtonRef = useRef<HTMLButtonElement>(null);
  const tripMenuRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  // výška obsahu před dočtením starších zpráv (aby obsah neposkočil)
  const prependFrom = useRef<number | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimers = useRef(new Map<number, number>());
  const markedRead = useRef(0);
  const nextImageId = useRef(0);
  // aktuální přílohy pro uvolnění náhledů při odchodu z konverzace
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const dragDepth = useRef(0);

  // načtení konverzace a posledních zpráv
  useEffect(() => {
    let ignore = false;
    Promise.all([messagesApi.get(token, conversationId), messagesApi.messages(token, conversationId)])
      .then(([data, page]) => {
        if (ignore) return;
        setConversation(data);
        setMessages(page.items);
        setHasMore(page.hasMore);
      })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, conversationId]);

  // po obnovení spojení se doplní zprávy, které přišly během výpadku
  const wasConnected = useRef(connected);
  useEffect(() => {
    if (connected && !wasConnected.current) {
      messagesApi.messages(token, conversationId)
        .then((page) => setMessages((current) => mergeMessages(current, page.items)))
        .catch(() => { /* zkusí se při další události */ });
      messagesApi.get(token, conversationId).then(setConversation).catch(() => {});
    }
    wasConnected.current = connected;
  }, [connected, token, conversationId]);

  const stopTyping = useCallback((userId: number) => {
    window.clearTimeout(typingTimers.current.get(userId));
    typingTimers.current.delete(userId);
    setTyping((current) => current.filter((id) => id !== userId));
  }, []);

  // události z WebSocketu pro tuto konverzaci
  useEffect(() => subscribe((event) => {
    if (event.conversationId !== conversationId) return;
    switch (event.type) {
      case 'MESSAGE':
        setMessages((current) => mergeMessages(current, [event.message]));
        stopTyping(event.message.senderId);
        break;
      case 'READ':
        setConversation((current) => current && {
          ...current,
          myLastReadId: event.userId === meId ? Math.max(current.myLastReadId ?? 0, event.lastReadId) : current.myLastReadId,
          members: current.members.map((m) => m.person.id === event.userId
            ? { ...m, lastReadId: Math.max(m.lastReadId ?? 0, event.lastReadId) } : m),
        });
        break;
      case 'TYPING': {
        if (event.userId === meId) break;
        window.clearTimeout(typingTimers.current.get(event.userId));
        typingTimers.current.set(event.userId, window.setTimeout(() => stopTyping(event.userId), TYPING_SHOW_MS));
        setTyping((current) => current.includes(event.userId) ? current : [...current, event.userId]);
        break;
      }
      case 'CONVERSATION':
        messagesApi.get(token, conversationId).then(setConversation).catch(() => {});
        break;
      case 'REMOVED':
        onRemoved();
        break;
    }
  }), [subscribe, conversationId, meId, token, onRemoved, stopTyping]);

  useEffect(() => {
    const timers = typingTimers.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  // přečtení: poslední zpráva od druhých, když je okno vidět (u žádosti až po přijetí)
  useEffect(() => {
    if (!conversation || conversation.status !== 'ACTIVE') return;
    const markLatest = () => {
      if (document.visibilityState !== 'visible') return;
      const latest = [...messages].reverse().find((m) => m.senderId !== meId);
      if (!latest || latest.id <= Math.max(markedRead.current, conversation.myLastReadId ?? 0)) return;
      markedRead.current = latest.id;
      messagesApi.markRead(token, conversationId, latest.id).catch(() => { markedRead.current = 0; });
    };
    markLatest();
    document.addEventListener('visibilitychange', markLatest);
    return () => document.removeEventListener('visibilitychange', markLatest);
  }, [messages, conversation, meId, token, conversationId]);

  // posun: po dočtení starších zůstane obsah na místě, nová zpráva posune dolů (když je uživatel u konce)
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    if (prependFrom.current !== null) {
      box.scrollTop += box.scrollHeight - prependFrom.current;
      prependFrom.current = null;
    } else if (stick.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, typing.length, conversation?.status]);

  // od konce konverzace „odjede“ jen skutečný posun nahoru; posun prohlížeče při růstu obsahu
  // (dočtené obrázky, ukotvení posunu) přilepení nezruší
  const lastTop = useRef(0);
  const onScroll = () => {
    const box = scrollRef.current;
    if (!box) return;
    if (box.scrollHeight - box.scrollTop - box.clientHeight < STICK_PX) stick.current = true;
    else if (box.scrollTop < lastTop.current - 2) stick.current = false;
    lastTop.current = box.scrollTop;
  };
  // obrázek se načte později než text – u konce konverzace zůstaneme
  const onMediaLoad = () => {
    const box = scrollRef.current;
    if (box && stick.current) box.scrollTop = box.scrollHeight;
  };
  // obsah může růst i bez události load (prohlížeč odkládá načítání obrázků mimo obrazovku)
  const loaded = conversation !== null;
  useEffect(() => {
    const box = scrollRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => { if (stick.current) box.scrollTop = box.scrollHeight; });
    Array.from(box.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [loaded, messages.length]);

  const loadOlder = async () => {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await messagesApi.messages(token, conversationId, messages[0].id);
      prependFrom.current = scrollRef.current?.scrollHeight ?? null;
      setMessages((current) => mergeMessages(current, page.items));
      setHasMore(page.hasMore);
    } catch {
      showAlert(t('messages.load_failed'), 'error');
    } finally {
      setLoadingOlder(false);
    }
  };

  // --- psaní -------------------------------------------------------------------------------------
  const removeImage = (id: number) => setImages((current) => {
    current.filter((image) => image.id === id).forEach((image) => URL.revokeObjectURL(image.url));
    return current.filter((image) => image.id !== id);
  });
  const clearImages = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    setImages([]);
  };
  useEffect(() => () => imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url)), []);

  // přidání vybraných, přetažených nebo vložených obrázků (zmenšení a odstranění EXIF jako u fotek cest)
  const addFiles = async (files: File[]) => {
    const candidates = files.filter(isImage);
    if (files.length > 0 && candidates.length === 0) {
      showAlert(t('messages.image_unsupported'), 'error');
      return;
    }
    const free = MAX_IMAGES - images.length;
    if (candidates.length > free) showAlert(t('messages.too_many_images', { max: MAX_IMAGES }), 'error');
    const chosen = candidates.slice(0, Math.max(0, free));
    if (chosen.length === 0) return;
    setPreparing(true);
    const results = await Promise.allSettled(chosen.map((file) => prepareImageForUpload(file)));
    const ready = results.flatMap((result) => result.status === 'fulfilled'
      ? [{ id: ++nextImageId.current, blob: result.value, url: URL.createObjectURL(result.value) }] : []);
    const failed = results.filter((result) => result.status === 'rejected') as PromiseRejectedResult[];
    if (failed.length > 0) {
      showAlert(failed.some((f) => f.reason instanceof UnsupportedImageError)
        ? t('messages.image_unsupported') : t('messages.image_failed'), 'error');
    }
    setImages((current) => [...current, ...ready].slice(0, MAX_IMAGES));
    setPreparing(false);
    inputRef.current?.focus();
  };

  const onTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    // pole roste s textem (do výšky danou ve stylech)
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
    const now = Date.now();
    if (e.target.value && now - lastTypingSent.current > TYPING_SEND_MS) {
      lastTypingSent.current = now;
      sendTyping(conversationId);
    }
  };

  const pickImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    void addFiles(files);
  };

  // vložení obrázku ze schránky (Ctrl+V)
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files).filter(isImage);
    if (files.length === 0) return;
    e.preventDefault();
    void addFiles(files);
  };

  // přetažení souborů do okna konverzace
  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');
  const dropEnabled = !!conversation && conversation.status === 'ACTIVE' && conversation.canSend;
  const onDragEnter = (e: React.DragEvent) => {
    if (!dropEnabled || !hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!dropEnabled || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (e: React.DragEvent) => {
    if (!dropEnabled || !hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void addFiles(Array.from(e.dataTransfer.files));
  };

  const closeTrips = useCallback(() => setTripsOpen(false), []);
  useDismiss(tripsOpen, [tripButtonRef, tripMenuRef], closeTrips);
  const myTrips = useMemo(() => [...trips].sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate)), [trips]);
  const chosenTrip = trips.find((trip) => trip.id === tripId) ?? null;

  const canSubmit = !sending && !preparing && (text.trim().length > 0 || images.length > 0 || !!tripId);
  const send = async () => {
    if (!canSubmit) return;
    setSending(true);
    try {
      const sent = await messagesApi.send(token, conversationId, { body: text, images: images.map((image) => image.blob), tripId });
      stick.current = true;
      setMessages((current) => mergeMessages(current, [sent]));
      setText('');
      if (inputRef.current) inputRef.current.style.height = '';
      clearImages();
      setTripId(null);
      lastTypingSent.current = 0;
    } catch {
      showAlert(t('messages.send_failed'), 'error');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter odešle, Shift+Enter nový řádek (při skládání znaků IME se neodesílá)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  // --- žádost o zprávu ---------------------------------------------------------------------------
  const respond = async (accept: boolean) => {
    setBusy(true);
    try {
      if (accept) setConversation(await messagesApi.accept(token, conversationId));
      else {
        await messagesApi.decline(token, conversationId);
        onRemoved();
      }
    } catch {
      showAlert(t('messages.action_failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // --- zobrazení ---------------------------------------------------------------------------------
  const people = useMemo(() => {
    const map = new Map<number, Person>();
    conversation?.members.forEach((m) => map.set(m.person.id, m.person));
    return map;
  }, [conversation]);

  // fotky alba pro prohlížeč (popisek = text zprávy u první fotky)
  const lightboxMessage = lightbox ? messages.find((m) => m.id === lightbox.messageId) : undefined;
  const albumPhotos: TripPhoto[] = useMemo(() => lightboxMessage ? lightboxMessage.imageUrls.map((url, i) => ({
    id: lightboxMessage.id * 100 + i, url, caption: i === 0 ? lightboxMessage.body : null,
    createdAt: lightboxMessage.createdAt, entryId: null,
  })) : [], [lightboxMessage]);

  if (failed) {
    return (
      <section className="chat-thread chat-thread-status">
        <button type="button" className="chat-back" onClick={onBack} aria-label={t('messages.back')}><ChevronLeft size={22} /></button>
        <p>{t('messages.not_found')}</p>
      </section>
    );
  }
  if (!conversation) return <section className="chat-thread chat-thread-status"><p>{t('social.loading')}</p></section>;

  const title = conversationTitle(conversation, t);
  const partner = directPartner(conversation);
  const seen = lastSeenState(messages, conversation, meId);
  const isGroup = conversation.type === 'GROUP';
  const typingNames = typing.map((id) => people.get(id)?.username).filter(Boolean) as string[];

  return (
    <section className={`chat-thread${dragging ? ' dragging' : ''}`} aria-label={title}
             onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      {dragging && (
        <div className="chat-drop" aria-hidden>
          <Images size={36} />
          <strong>{t('messages.drop_hint')}</strong>
        </div>
      )}
      <header className="chat-header">
        <button type="button" className="chat-back" onClick={onBack} aria-label={t('messages.back')}><ChevronLeft size={24} /></button>
        {partner ? (
          <Link to={`/users/${partner.id}`} className="chat-header-who">
            <ChatAvatar conversation={conversation} size={40} />
            <span><strong>{title}</strong><small>@{partner.username}</small></span>
          </Link>
        ) : (
          <button type="button" className="chat-header-who" onClick={() => setSettingsOpen(true)} disabled={conversation.status !== 'ACTIVE'}>
            <ChatAvatar conversation={conversation} size={40} />
            <span>
              <strong>{title}</strong>
              <small>{typingNames.length > 0 ? t('messages.typing', { name: typingNames.join(', ') })
                : conversation.members.map((m) => m.person.username).join(', ')}</small>
            </span>
          </button>
        )}
        {isGroup && conversation.status === 'ACTIVE' && (
          <button type="button" className="icon-btn chat-header-settings" onClick={() => setSettingsOpen(true)}
                  aria-label={t('messages.group_settings')} title={t('messages.group_settings')}>
            <Settings2 size={20} />
          </button>
        )}
      </header>

      <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
        {hasMore && (
          <div className="chat-older">
            <button type="button" className="btn btn-ghost btn-sm" onClick={loadOlder} disabled={loadingOlder}>
              {loadingOlder ? t('social.loading') : t('messages.load_older')}
            </button>
          </div>
        )}

        {messages.length === 0 && (
          <div className="chat-intro">
            <ChatAvatar conversation={conversation} size={84} />
            <strong>{title}</strong>
            <p>{conversation.pending ? t('messages.intro_request', { name: title })
              : isGroup ? t('messages.intro_group') : t('messages.intro_direct', { name: title })}</p>
          </div>
        )}

        <ol className="chat-messages" aria-live="polite" aria-relevant="additions">
          {groupByDay(messages).map((group) => (
            <li key={group.day} className="chat-day">
              <h3 className="chat-day-label"><span>{dayLabel(group.day, lang)}</span></h3>
              <ol>
                {group.items.map((message, i) => {
                  const mine = message.senderId === meId;
                  const sender = people.get(message.senderId);
                  const first = !sameRun(group.items[i - 1], message);
                  const last = !sameRun(message, group.items[i + 1]);
                  const count = message.imageUrls.length;
                  return (
                    <li key={message.id} className={`chat-message${mine ? ' mine' : ''}${first ? ' first' : ''}${last ? ' last' : ''}`}>
                      {!mine && (
                        <span className="chat-message-avatar">
                          {last && (sender ? <PersonAvatar person={sender} size={30} /> : <span className="chat-avatar-empty" />)}
                        </span>
                      )}
                      <div className="chat-message-body">
                        {isGroup && !mine && first && (
                          <span className="chat-sender">{sender?.username ?? t('messages.former_member')}</span>
                        )}
                        {count > 0 && (
                          // album: vidět je první fotka, další naznačuje „balíček“ za ní a počet; zbytek v prohlížeči
                          <button type="button" className={`chat-image${count > 1 ? ' stack' : ''}`}
                                  onClick={() => setLightbox({ messageId: message.id, index: 0 })}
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
                        {last && (
                          <time className="chat-time" dateTime={message.createdAt}>
                            {clockTime(message.createdAt, lang)}
                            {seen?.messageId === message.id && (
                              <span className="chat-seen"> · {seen.seen ? t('messages.seen') : t('messages.sent')}</span>
                            )}
                          </time>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>

        {typingNames.length > 0 && (
          <p className="chat-typing" aria-live="polite">
            <span className="chat-typing-dots" aria-hidden><i /><i /><i /></span>
            {t('messages.typing', { name: typingNames.join(', ') })}
          </p>
        )}
      </div>

      {conversation.status === 'REQUEST' ? (
        <div className="chat-request">
          <p><strong>{t('messages.request_title', { name: title })}</strong></p>
          <p>{t('messages.request_text')}</p>
          <div className="chat-request-actions">
            <button type="button" className="btn btn-danger" onClick={() => respond(false)} disabled={busy}>{t('messages.decline')}</button>
            <button type="button" className="btn btn-primary" onClick={() => respond(true)} disabled={busy}>{t('messages.accept')}</button>
          </div>
        </div>
      ) : !conversation.canSend ? (
        <p className="chat-notice">{t('messages.cannot_send')}</p>
      ) : (
        <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {conversation.pending && <p className="chat-pending">{t('messages.pending', { name: title })}</p>}
          {(images.length > 0 || chosenTrip || preparing) && (
            <div className="chat-attachments">
              {images.map((image, i) => (
                <span key={image.id} className="chat-attachment">
                  <img src={image.url} alt={t('messages.attached_photo_n', { n: i + 1 })} />
                  <button type="button" onClick={() => removeImage(image.id)}
                          aria-label={t('messages.remove_photo_n', { n: i + 1 })}><X size={14} /></button>
                </span>
              ))}
              {preparing && <span className="chat-attachment preparing" role="status">{t('messages.preparing')}</span>}
              {chosenTrip && (
                <span className="chat-attachment trip">
                  <img src={countryFlag(chosenTrip.country.isoCode)} alt="" />
                  {t(`countries.${chosenTrip.country.isoCode}`)}
                  <button type="button" onClick={() => setTripId(null)} aria-label={t('messages.remove_attachment')}><X size={14} /></button>
                </span>
              )}
            </div>
          )}
          <div className="chat-composer-row">
            <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={pickImages} />
            <button type="button" className="chat-tool" onClick={() => fileRef.current?.click()}
                    disabled={images.length >= MAX_IMAGES}
                    aria-label={t('messages.attach_photo')} title={t('messages.attach_photo')}>
              <ImagePlus size={21} />
            </button>
            <div className="chat-trip-menu-anchor">
              <button ref={tripButtonRef} type="button" className="chat-tool" onClick={() => setTripsOpen((open) => !open)}
                      aria-expanded={tripsOpen} aria-haspopup="menu" aria-label={t('messages.share_trip')} title={t('messages.share_trip')}>
                <MapPinned size={21} />
              </button>
              {tripsOpen && (
                <div ref={tripMenuRef} className="chat-trip-menu" role="menu" aria-label={t('messages.share_trip')}>
                  {myTrips.length === 0 ? <p>{t('messages.no_trips')}</p> : myTrips.map((trip) => (
                    <button key={trip.id} type="button" role="menuitem"
                            onClick={() => { setTripId(trip.id); setTripsOpen(false); inputRef.current?.focus(); }}>
                      <img src={countryFlag(trip.country.isoCode)} alt="" />
                      <span>
                        <strong>{t(`countries.${trip.country.isoCode}`)}</strong>
                        <small>{new Date(trip.arrivalDate).toLocaleDateString(lang, { month: 'long', year: 'numeric' })}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <textarea ref={inputRef} className="chat-input" rows={1} value={text} maxLength={MAX_LENGTH}
                      onChange={onTextChange} onKeyDown={onKeyDown} onPaste={onPaste}
                      placeholder={t('messages.placeholder')} aria-label={t('messages.placeholder')} />
            <button type="submit" className="chat-send" disabled={!canSubmit} aria-label={t('messages.send')} title={t('messages.send')}>
              <SendHorizontal size={20} />
            </button>
          </div>
        </form>
      )}

      {lightbox && albumPhotos[lightbox.index] && (
        <Suspense fallback={null}>
          <PhotoLightbox photos={albumPhotos} index={lightbox.index}
                         onIndexChange={(index) => setLightbox({ ...lightbox, index })} onClose={() => setLightbox(null)} />
        </Suspense>
      )}
      {settingsOpen && isGroup && (
        <Suspense fallback={null}>
          <GroupSettingsDialog conversation={conversation} onClose={() => setSettingsOpen(false)}
                               onUpdated={setConversation} onLeft={onRemoved} />
        </Suspense>
      )}
    </section>
  );
};

export default ChatThread;
