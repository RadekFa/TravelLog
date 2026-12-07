import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AtSign, Bell, Heart, MessageCircle, Reply, ShieldAlert, UserCheck, UserPlus, Users, type LucideIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { notificationsApi, type AppNotification, type NotificationType } from "../services/notificationsApi";
import { countryFlag } from "../utils/countryAssets";
import { useDismiss } from "../utils/floating";
import { timeAgo } from "../utils/timeAgo";
import PersonAvatar from "./PersonAvatar";
import "../styles/componentsStyles/NotificationBell.scss";

// jak často se v pozadí zjišťuje počet nepřečtených
const POLL_MS = 60_000;

const ICONS: Record<NotificationType, LucideIcon> = {
  TRIP_LIKE: Heart,
  TRIP_COMMENT: MessageCircle,
  COMMENT_REPLY: Reply,
  COMMENT_LIKE: Heart,
  COMMENT_MENTION: AtSign,
  FOLLOW_REQUEST: UserPlus,
  NEW_FOLLOWER: UserPlus,
  FOLLOW_ACCEPTED: UserCheck,
  TRIP_COMPANION: Users,
  MODERATION_COMMENT: ShieldAlert,
  MODERATION_NOTE: ShieldAlert,
  MODERATION_MESSAGE: ShieldAlert,
};

// filtr v panelu: lidé (sledování, spolucestující) a reakce na cesty a komentáře; moderace jen ve Vše
type NotificationFilter = "all" | "people" | "reactions";
const FILTER_TYPES: Record<Exclude<NotificationFilter, "all">, NotificationType[]> = {
  people: ["FOLLOW_REQUEST", "NEW_FOLLOWER", "FOLLOW_ACCEPTED", "TRIP_COMPANION"],
  reactions: ["TRIP_LIKE", "TRIP_COMMENT", "COMMENT_REPLY", "COMMENT_LIKE", "COMMENT_MENTION"],
};
const FILTERS: NotificationFilter[] = ["all", "people", "reactions"];

// kam upozornění vede
const targetOf = (n: AppNotification) =>
  n.type === "FOLLOW_REQUEST" ? "/friends?tab=people&list=requests"
    : (n.type === "NEW_FOLLOWER" || n.type === "FOLLOW_ACCEPTED") && n.actor ? `/users/${n.actor.id}`
    : n.type === "MODERATION_MESSAGE" ? "/messages"
    : `/trips/${n.tripId}`;

const NotificationItem: React.FC<{ item: AppNotification; onOpen: () => void }> = ({ item, onOpen }) => {
  const { t, lang } = useLanguage();
  const Icon = ICONS[item.type];
  const country = item.countryCode ? t(`countries.${item.countryCode}`) : "";
  return (
    <li className={item.unread ? "unread" : undefined}>
      <Link to={targetOf(item)} onClick={onOpen}>
        <span className="notif-avatar">
          {item.actor ? (
            <>
              <PersonAvatar person={item.actor} size={40} />
              <span className={`notif-badge type-${item.type.toLowerCase()}`}><Icon size={11} /></span>
            </>
          ) : <span className="notif-moderator"><Icon size={20} aria-hidden /></span>}
        </span>
        <span className="notif-text">
          <span>
            {item.actor ? <strong>{item.actor.username}</strong> : <strong>{t('notifications.moderator')}</strong>}{" "}
            {t(`notifications.${item.type}${item.type === "COMMENT_MENTION" && !item.countryCode ? "_hidden" : ""}`, { country })}
          </span>
          {item.text && <span className="notif-quote">„{item.text}“</span>}
          <time dateTime={item.date}>{timeAgo(item.date, lang)}</time>
        </span>
        {item.countryCode && <img className="notif-flag" src={countryFlag(item.countryCode)} alt="" />}
        {item.unread && <span className="notif-dot" aria-label={t('notifications.unread')} />}
      </Link>
    </li>
  );
};

// zvoneček vpravo nahoře na všech stránkách: počet nepřečtených a po otevření všechna upozornění
const NotificationBell: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // počet nepřečtených: hned, pak pravidelně a po návratu do okna
  useEffect(() => {
    if (!token) return;
    let ignore = false;
    const refresh = () => notificationsApi.get(token)
      .then((data) => { if (!ignore) setUnread(data.unread); })
      .catch(() => { /* počet se zkusí znovu při dalším obnovení */ });
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      ignore = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [token]);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [buttonRef, panelRef], close);

  // otevření načte upozornění a označí je jako přečtená (zvýraznění nových zůstane do zavření panelu)
  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setFilter("all");
    try {
      const data = await notificationsApi.get(token);
      setItems(data.items);
      if (data.unread > 0) await notificationsApi.markSeen(token);
      setUnread(0);
    } catch {
      setItems((current) => current ?? []);
    }
  };

  const shown = (items ?? []).filter((n) => filter === "all" || FILTER_TYPES[filter].includes(n.type));

  return (
    <>
      <button ref={buttonRef} type="button" className={`notif-bell${open ? " open" : ""}`} onClick={toggle}
              aria-expanded={open} aria-haspopup="dialog"
              aria-label={unread > 0 ? t('notifications.bell_unread', { count: unread }) : t('notifications.title')}>
        <Bell size={20} />
        {unread > 0 && <span className="notif-count" aria-hidden>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && createPortal(
        <div ref={panelRef} className="notif-panel" role="dialog" aria-label={t('notifications.title')}>
          <header>
            <h2>{t('notifications.title')}</h2>
            {items !== null && items.length > 0 && (
              <div className="segmented notif-filters" role="group" aria-label={t('notifications.filter_label')}>
                {FILTERS.map((name) => (
                  <button key={name} type="button" className={filter === name ? "active" : ""} aria-pressed={filter === name}
                          onClick={() => setFilter(name)}>
                    {t(`notifications.filter_${name}`)}
                  </button>
                ))}
              </div>
            )}
          </header>
          {items === null ? (
            <p className="notif-empty">{t('social.loading')}</p>
          ) : items.length === 0 ? (
            <p className="notif-empty"><Bell size={22} aria-hidden /> {t('notifications.empty')}</p>
          ) : (
            <div className="notif-list">
              {shown.length === 0 && <p className="notif-empty">{t('notifications.filter_empty')}</p>}
              {([["new", shown.filter((n) => n.unread)], ["earlier", shown.filter((n) => !n.unread)]] as const).map(([section, list]) =>
                list.length > 0 && (
                  <section key={section}>
                    <h3>{t(`notifications.section_${section}`)}</h3>
                    <ul>{list.map((item, i) => <NotificationItem key={`${item.type}-${item.actor?.id ?? "mod"}-${item.date}-${i}`} item={item} onOpen={close} />)}</ul>
                  </section>
                ))}
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
};

export default NotificationBell;
