import React, { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { reactionsApi } from "../services/reactionsApi";
import type { Person } from "../services/socialApi";
import { activeMention, insertMention } from "../utils/mentions";
import { floatingPosition, placeBelow } from "../utils/floating";
import PersonAvatar from "./PersonAvatar";
import "../styles/componentsStyles/MentionInput.scss";

const SHOWN = 6;

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  tripId: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
};

// pole komentáře, které po napsání „@“ nabídne, koho označit (autor cesty, komentující a přátelé, kteří cestu vidí)
// šipky vybírají, Enter nebo Tab vloží jméno, Escape nabídku zavře
const MentionInput: React.FC<Props> = ({ value, onChange, tripId, inputRef, onKeyDown, onBlur, ...rest }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  const listId = useId();
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [candidates, setCandidates] = useState<Person[] | null>(null);
  const [active, setActive] = useState(0);
  const [style, setStyle] = useState<CSSProperties>({});

  const options = useMemo(() => {
    if (!mention || !candidates) return [];
    const q = mention.query.toLowerCase();
    const starts = candidates.filter((p) => p.username.toLowerCase().startsWith(q));
    const contains = candidates.filter((p) => !starts.includes(p)
      && (p.username.toLowerCase().includes(q) || (p.fullName ?? "").toLowerCase().includes(q)));
    return [...starts, ...contains].slice(0, SHOWN);
  }, [mention, candidates]);
  const open = mention !== null && options.length > 0;

  // návrhy se načtou při prvním „@“
  useEffect(() => {
    if (!mention || candidates) return;
    let ignore = false;
    reactionsApi.mentionCandidates(token, tripId)
      .then((list) => { if (!ignore) setCandidates(list); })
      .catch(() => { if (!ignore) setCandidates([]); });
    return () => { ignore = true; };
  }, [mention, candidates, token, tripId]);

  // nabídka nad polem (pod ním, když nahoře není místo); vykresluje se mimo kartu, aby ji neořízla
  useEffect(() => {
    if (!open || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setStyle({ ...floatingPosition(rect, "start", placeBelow(rect, 46 * options.length + 16)), width: Math.min(rect.width, 320) });
  }, [open, options.length, ref]);

  const detect = (input: HTMLInputElement) => {
    const found = activeMention(input.value, input.selectionStart ?? input.value.length);
    setMention(found);
    setActive(0);
  };

  const choose = (person: Person) => {
    const input = ref.current;
    if (!input || !mention) return;
    const result = insertMention(value, input.selectionStart ?? value.length, mention.start, person.username);
    onChange(result.value);
    setMention(null);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(result.caret, result.caret);
    });
  };

  const keyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (i + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        choose(options[active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMention(null);
        return;
      }
    }
    onKeyDown?.(e);
  };

  return (
    <>
      <input
        {...rest}
        ref={ref}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); detect(e.target); }}
        onKeyDown={keyDown}
        onClick={(e) => detect(e.currentTarget)}
        onBlur={(e) => { setMention(null); onBlur?.(e); }}
      />
      {open && createPortal(
        <ul id={listId} role="listbox" className="mention-list" style={style} aria-label={t("mentions.label")}>
          {options.map((person, i) => (
            <li key={person.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? "active" : ""}
                // mousedown místo click: pole nesmí ztratit fokus, jinak by se nabídka zavřela dřív, než se jméno vloží
                onMouseDown={(e) => { e.preventDefault(); choose(person); }}
                onMouseEnter={() => setActive(i)}>
              <PersonAvatar person={person} size={28} />
              <span>
                <strong>@{person.username}</strong>
                {person.fullName && <small>{person.fullName}</small>}
              </span>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  );
};

export default MentionInput;
