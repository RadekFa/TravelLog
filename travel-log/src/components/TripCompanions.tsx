import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, LogOut, Search, UserPlus, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import type { Trip, TripCompanion } from "../context/TripContext";
import { companionsApi, MAX_COMPANIONS } from "../services/companionsApi";
import { socialApi, type Person } from "../services/socialApi";
import PersonAvatar from "./PersonAvatar";
import ConfirmPopover from "./ConfirmPopover";
import "../styles/componentsStyles/TripCompanions.scss";

// spolucestující jako osoba pro avatar (bez fotky – tu ukazuje až jeho profil podle soukromí)
const asPerson = (c: TripCompanion): Person => ({ id: c.id, username: c.username, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: "APPROVED" });

// výběr přátel, se kterými autor jel
const CompanionPicker: React.FC<{ selected: number[]; onSave: (ids: number[]) => Promise<void>; onCancel: () => void }> = ({ selected, onSave, onCancel }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [chosen, setChosen] = useState<number[]>(selected);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    socialApi.friends(token).then((list) => { if (!ignore) setFriends(list); }).catch(() => { if (!ignore) setFriends([]); });
    return () => { ignore = true; };
  }, [token]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (friends ?? []).filter((f) => !q || f.username.toLowerCase().includes(q) || (f.fullName ?? "").toLowerCase().includes(q));
  }, [friends, query]);

  const toggle = (id: number) => setChosen((list) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const full = chosen.length >= MAX_COMPANIONS;

  const save = async () => {
    setBusy(true);
    try {
      await onSave(chosen);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="companion-picker">
      {friends === null ? <p className="companion-hint">{t("social.loading")}</p>
        : friends.length === 0 ? <p className="companion-hint">{t("companions.no_friends")}</p>
        : (
          <>
            {friends.length > 6 && (
              <label className="companion-search">
                <Search size={16} aria-hidden />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("companions.search")}
                       aria-label={t("companions.search")} />
              </label>
            )}
            <ul className="companion-options">
              {visible.map((friend) => {
                const on = chosen.includes(friend.id);
                return (
                  <li key={friend.id}>
                    <label className={on ? "selected" : ""}>
                      <input type="checkbox" checked={on} disabled={!on && full} onChange={() => toggle(friend.id)} />
                      <PersonAvatar person={friend} size={34} />
                      <span><strong>{friend.username}</strong>{friend.fullName && <small>{friend.fullName}</small>}</span>
                      {on && <Check size={16} className="companion-check" aria-hidden />}
                    </label>
                  </li>
                );
              })}
            </ul>
            {full && <p className="companion-hint">{t("companions.max", { max: MAX_COMPANIONS })}</p>}
          </>
        )}
      <div className="companion-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>{t("companions.cancel")}</button>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || friends === null} onClick={save}>{t("companions.save")}</button>
      </div>
    </div>
  );
};

// karta spolucestujících v detailu cesty: autor je vybírá z přátel, označený se může odebrat
const TripCompanions: React.FC<{ trip: Trip; readOnly: boolean; onChanged?: () => void }> = ({ trip, readOnly, onChanged }) => {
  const { token, user } = useAuth();
  const { t, plural } = useLanguage();
  const { showAlert } = useAlertToast();
  const [companions, setCompanions] = useState<TripCompanion[]>(trip.companions ?? []);
  const [editing, setEditing] = useState(false);
  const tagged = companions.some((c) => c.username === user?.username);

  // cizí cesta bez spolucestujících kartu nepotřebuje
  if (readOnly && companions.length === 0) return null;

  const save = async (ids: number[]) => {
    try {
      setCompanions(await companionsApi.set(token, trip.id, ids));
      setEditing(false);
      onChanged?.();
      showAlert(t("companions.saved"), "success");
    } catch {
      showAlert(t("companions.failed"), "error");
    }
  };

  const leave = async () => {
    try {
      await companionsApi.leave(token, trip.id);
      setCompanions((list) => list.filter((c) => c.username !== user?.username));
      showAlert(t("companions.left"), "success");
    } catch {
      showAlert(t("companions.failed"), "error");
    }
  };

  return (
    <section className="card trip-companions fade-in-up" aria-labelledby="companions-title">
      <header className="trip-companions-head">
        <span className="trip-companions-icon"><Users size={20} aria-hidden /></span>
        <div>
          <h2 id="companions-title">{t("companions.title")}</h2>
          <p>{companions.length === 0 ? t("companions.empty") : plural("companions.count", companions.length)}</p>
        </div>
        {!readOnly && !editing && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
            <UserPlus size={16} aria-hidden /> {t(companions.length ? "companions.edit" : "companions.add")}
          </button>
        )}
        {readOnly && tagged && (
          <ConfirmPopover
            message={t("companions.leave_confirm")} confirmLabel={t("common.remove")} cancelLabel={t("common.cancel")}
            align="end" onConfirm={leave}
            renderTrigger={(toggle, open) => (
              <button type="button" className="btn btn-ghost btn-sm" onClick={toggle} aria-expanded={open}>
                <LogOut size={16} aria-hidden /> {t("companions.leave")}
              </button>
            )}
          />
        )}
      </header>
      {editing ? (
        <CompanionPicker selected={companions.map((c) => c.id)} onSave={save} onCancel={() => setEditing(false)} />
      ) : companions.length > 0 && (
        <ul className="trip-companions-list">
          {companions.map((c) => (
            <li key={c.id}>
              <Link to={`/users/${c.id}`}><PersonAvatar person={asPerson(c)} size={30} /> @{c.username}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default TripCompanions;
