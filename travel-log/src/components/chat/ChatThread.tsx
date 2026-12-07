import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ChevronLeft, ImagePlus, Images, MapPinned, Reply, SendHorizontal, Settings2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMessages } from '../../context/MessagesContext';
import { useTrips } from '../../context/TripContext';
import { useAlertToast } from '../../context/AlertToastContext';
import type { TripPhoto } from '../../context/TripContext';
import { messagesApi, type ChatMessage, type Conversation } from '../../services/messagesApi';
import type { Person } from '../../services/socialApi';
import { countryFlag } from '../../utils/countryAssets';
import { prepareImageForUpload, UnsupportedImageError } from '../../utils/image';
import { useDismiss } from '../../utils/floating';
import {
  applyUpdate, conversationTitle, dayLabel, directPartner, firstUnreadId, groupByDay, lastSeenState, mergeMessages,
  quoteText, toReplyPreview,
} from '../../utils/chat';
import { loadDraft, saveDraft } from '../../utils/chatDrafts';
import ChatAvatar from './ChatAvatar';
import ChatDialog from './ChatDialog';
import ChatMessageItem from './ChatMessageItem';

const PhotoLightbox = lazy(() => import('../PhotoLightbox'));
const GroupSettingsDialog = lazy(() => import('./GroupSettingsDialog'));
const ReportDialog = lazy(() => import('../ReportDialog'));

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
// zvýraznění citované zprávy po přeskočení na ni
const HIGHLIGHT_MS = 1600;

interface Props {
  conversationId: number;
  onBack: () => void;
  // konverzace zanikla nebo jsem z ní odešel(la)
  onRemoved: () => void;
}

const sameRun = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
  !!a && !!b && a.senderId === b.senderId
  && Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < RUN_GAP_MS;

/*
otevřená konverzace: zprávy po dnech, dočítání starších, „píše…“, „přečteno“, žádost o zprávu
a pole pro psaní s přílohou (fotka nebo vlastní cesta)
- odpověď s citací, reakce emoji, smazání vlastní a nahlášení cizí zprávy (viz ChatMessageItem)
- oddělovač „Nové zprávy“ před první nepřečtenou a tlačítko dolů s počtem zpráv, které mezitím přišly
- rozepsaný text zůstává uložený pro každou konverzaci zvlášť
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
  const [text, setText] = useState(() => loadDraft(meId, conversationId));
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // zpráva s ukázanými akcemi (dotykový displej) a zvýrazněná zpráva po kliknutí na citaci
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  // první nepřečtená zpráva při otevření konverzace (oddělovač „Nové zprávy“)
  const [unreadFrom, setUnreadFrom] = useState<number | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  // zprávy od ostatních, které přišly, zatímco jsem byl(a) výš v konverzaci
  const [missed, setMissed] = useState(0);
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
  const initialScrollDone = useRef(false);
  const lastTop = useRef(0);
  const highlightTimer = useRef<number | undefined>(undefined);

  // načtení konverzace a posledních zpráv
  useEffect(() => {
    let ignore = false;
    Promise.all([messagesApi.get(token, conversationId), messagesApi.messages(token, conversationId)])
      .then(([data, page]) => {
        if (ignore) return;
        setConversation(data);
        setMessages(page.items);
        setHasMore(page.hasMore);
        setUnreadFrom(firstUnreadId(page.items, data.myLastReadId, meId));
      })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, conversationId, meId]);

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
        if (event.message.senderId !== meId && !stick.current) setMissed((n) => n + 1);
        break;
      case 'UPDATED': {
        const updated = event.message;
        setMessages((current) => applyUpdate(current, updated));
        // rozepsaná odpověď na zprávu, kterou autor mezitím smazal, se zruší
        if (updated.deleted) setReplyTo((current) => current?.id === updated.id ? null : current);
        break;
      }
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
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(highlightTimer.current);
    };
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
    // po otevření: k oddělovači „Nové zprávy“, pokud je nad koncem; jinak na konec
    if (!initialScrollDone.current) {
      initialScrollDone.current = true;
      const divider = box.querySelector<HTMLElement>('.chat-unread-divider');
      if (divider) {
        box.scrollTop += divider.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
        stick.current = box.scrollHeight - box.scrollTop - box.clientHeight < STICK_PX;
        lastTop.current = box.scrollTop;
        return;
      }
    }
    if (prependFrom.current !== null) {
      box.scrollTop += box.scrollHeight - prependFrom.current;
      prependFrom.current = null;
    } else if (stick.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, typing.length, conversation?.status]);

  // od konce konverzace „odjede“ jen skutečný posun nahoru; posun prohlížeče při růstu obsahu
  // (dočtené obrázky, ukotvení posunu) přilepení nezruší
  const onScroll = () => {
    const box = scrollRef.current;
    if (!box) return;
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < STICK_PX;
    if (near) stick.current = true;
    else if (box.scrollTop < lastTop.current - 2) stick.current = false;
    lastTop.current = box.scrollTop;
    setAtBottom(near);
    if (near) setMissed(0);
  };
  const jumpToLatest = () => {
    const box = scrollRef.current;
    if (!box) return;
    stick.current = true;
    setMissed(0);
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };
  // obrázek se načte později než text – u konce konverzace zůstaneme
  const onMediaLoad = () => {
    const box = scrollRef.current;
    if (box && stick.current) box.scrollTop = box.scrollHeight;
  };
  // obsah může růst i bez události load (prohlížeč odkládá načítání obrázků mimo obrazovku);
  // okno se zase zmenší, když nad polem pro psaní přibude citace nebo přílohy
  const loaded = conversation !== null;
  useEffect(() => {
    const box = scrollRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => { if (stick.current) box.scrollTop = box.scrollHeight; });
    observer.observe(box);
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

  // výška pole podle textu (do výšky dané ve stylech), i pro uložený koncept po otevření
  const fitInput = (input: HTMLTextAreaElement) => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  const canWrite = !!conversation && conversation.status === 'ACTIVE' && conversation.canSend;
  useLayoutEffect(() => {
    if (canWrite && inputRef.current && inputRef.current.value) fitInput(inputRef.current);
  }, [canWrite]);

  const onTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    saveDraft(meId, conversationId, e.target.value);
    fitInput(e.target);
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
  const dropEnabled = canWrite;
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
      const sent = await messagesApi.send(token, conversationId,
        { body: text, images: images.map((image) => image.blob), tripId, replyToId: replyTo?.id });
      stick.current = true;
      setMessages((current) => mergeMessages(current, [sent]));
      setText('');
      saveDraft(meId, conversationId, '');
      setReplyTo(null);
      // po vlastní odpovědi už oddělovač nových zpráv nemá smysl
      setUnreadFrom(null);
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
    } else if (e.key === 'Escape' && replyTo) {
      e.preventDefault();
      setReplyTo(null);
    }
  };

  // --- akce se zprávami --------------------------------------------------------------------------
  const startReply = (message: ChatMessage) => {
    setReplyTo(message);
    inputRef.current?.focus();
  };

  const react = async (message: ChatMessage, code: string | null) => {
    try {
      const updated = code
        ? await messagesApi.react(token, conversationId, message.id, code)
        : await messagesApi.unreact(token, conversationId, message.id);
      setMessages((current) => applyUpdate(current, updated));
    } catch {
      showAlert(t('messages.action_failed'), 'error');
    }
  };

  const deleteMessage = async () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setDeleting(true);
    try {
      await messagesApi.deleteMessage(token, conversationId, target.id);
      const placeholder: ChatMessage = { ...target, body: null, imageUrls: [], trip: null, tripUnavailable: false,
        replyTo: null, reactions: [], deleted: true };
      setMessages((current) => applyUpdate(current, placeholder));
      if (replyTo?.id === target.id) setReplyTo(null);
      setConfirmDelete(null);
    } catch {
      showAlert(t('messages.action_failed'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  // kliknutí na citaci: přeskočí na původní zprávu (pokud je načtená) a krátce ji zvýrazní
  const showQuoted = (messageId: number) => {
    const target = scrollRef.current?.querySelector<HTMLElement>(`#chat-message-${messageId}`);
    if (!target) {
      showAlert(t('messages.quote_not_loaded'), 'info');
      return;
    }
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    setHighlightId(messageId);
    window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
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

      <div className="chat-scroll-wrap">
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
                {group.items.map((message, i) => (
                  <React.Fragment key={message.id}>
                    {message.id === unreadFrom && (
                      <li className="chat-unread-divider" role="separator"><span>{t('messages.new_messages')}</span></li>
                    )}
                    <ChatMessageItem message={message} meId={meId} people={people} isGroup={isGroup}
                                     first={!sameRun(group.items[i - 1], message)} last={!sameRun(message, group.items[i + 1])}
                                     status={seen?.messageId === message.id ? (seen.seen ? t('messages.seen') : t('messages.sent')) : null}
                                     canInteract={canWrite} selected={selectedId === message.id} highlighted={highlightId === message.id}
                                     onSelect={setSelectedId} onReply={startReply} onReact={react} onDelete={setConfirmDelete} onReport={setReporting}
                                     onOpenImages={(m) => setLightbox({ messageId: m.id, index: 0 })}
                                     onQuoteClick={showQuoted} onMediaLoad={onMediaLoad} />
                  </React.Fragment>
                ))}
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
      {!atBottom && (
        <button type="button" className="chat-jump" onClick={jumpToLatest}
                aria-label={missed > 0 ? t('messages.new_below', { count: missed }) : t('messages.jump_latest')}
                title={t('messages.jump_latest')}>
          <ArrowDown size={20} />
          {missed > 0 && <span className="chat-jump-count" aria-hidden>{missed > 99 ? '99+' : missed}</span>}
        </button>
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
          {replyTo && (
            <div className="chat-replying">
              <Reply size={18} aria-hidden />
              <span>
                <strong>{replyTo.senderId === meId ? t('messages.replying_own')
                  : t('messages.replying_to', { name: people.get(replyTo.senderId)?.username ?? t('messages.former_member') })}</strong>
                <small>{quoteText(toReplyPreview(replyTo), t)}</small>
              </span>
              <button type="button" onClick={() => { setReplyTo(null); inputRef.current?.focus(); }}
                      aria-label={t('messages.cancel_reply')} title={t('messages.cancel_reply')}><X size={16} /></button>
            </div>
          )}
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
      {confirmDelete && (
        <ChatDialog title={t('messages.delete_title')} onClose={() => { if (!deleting) setConfirmDelete(null); }} className="chat-confirm">
          <p>{t('messages.delete_text')}</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void deleteMessage()} disabled={deleting}>
              {t('common.delete')}
            </button>
          </div>
        </ChatDialog>
      )}
      {reporting && (
        <Suspense fallback={null}>
          <ReportDialog targetType="MESSAGE" targetId={reporting.id} onClose={() => setReporting(null)} />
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
