import React, { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { reactionsApi, type MentionCandidate } from "../services/reactionsApi";
import { activeMention, insertMention } from "../utils/mentions";
import { floatingPosition, placeBelow } from "../utils/floating";
import PersonAvatar from "./PersonAvatar";
import "../styles/componentsStyles/MentionInput.scss";

const SHOWN = 6;
const DEBOUNCE_MS = 150;

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  tripId: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
};

// pole komentáře, které po napsání „@“ nabídne, koho označit: hned lidi z okolí cesty, po dalších písmenech kohokoli
// šipky vybírají, Enter nebo Tab vloží jméno, Escape nabídku zavře; kdo cestu nevidí, má u sebe poznámku (upozornění nedostane)
const MentionInput: React.FC<Props> = ({ value, onChange, tripId, inputRef, onKeyDown, onBlur, ...rest }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  const listId = useId();
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [options, setOptions] = useState<MentionCandidate[]>([]);
  const [active, setActive] = useState(0);
  const [style, setStyle] = useState<CSSProperties>({});
  const query = mention?.query ?? null;
  const open = mention !== null && options.length > 0;

  // návrhy podle rozepsaného jména (s krátkou prodlevou, aby se nehledalo po každém písmenu)
  useEffect(() => {
    if (query === null) return;
    let ignore = false;
    const timer = window.setTimeout(() => {
      reactionsApi.mentionCandidates(token, tripId, query)
        .then((list) => { if (!ignore) { setOptions(list.slice(0, SHOWN)); setActive(0); } })
        .catch(() => { if (!ignore) setOptions([]); });
    }, DEBOUNCE_MS);
    return () => { ignore = true; clearTimeout(timer); };
  }, [query, token, tripId]);

  // nabídka drží u pole i při posouvání stránky a změně velikosti okna (nad polem, pod ním jen bez místa nahoře)
  const count = options.length;
  useEffect(() => {
    if (!open) return;
    const input = ref.current;
    const place = () => {
      if (!input) return;
      const rect = input.getBoundingClientRect();
      setStyle({ ...floatingPosition(rect, "start", placeBelow(rect, 52 * count + 16)), width: Math.min(Math.max(rect.width, 240), 340) });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, count, ref]);

  const detect = (input: HTMLInputElement) => {
    const found = activeMention(input.value, input.selectionStart ?? input.value.length);
    setMention(found);
    if (!found) setOptions([]);
  };

  const close = () => {
    setMention(null);
    setOptions([]);
  };

  const choose = (candidate: MentionCandidate) => {
    const input = ref.current;
    if (!input || !mention) return;
    const result = insertMention(value, input.selectionStart ?? value.length, mention.start, candidate.person.username);
    onChange(result.value);
    close();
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
        close();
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
        onBlur={(e) => { close(); onBlur?.(e); }}
      />
      {open && createPortal(
        <ul id={listId} role="listbox" className="mention-list" style={style} aria-label={t("mentions.label")}>
          {options.map((option, i) => (
            <li key={option.person.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                className={`${i === active ? "active" : ""}${option.canSee ? "" : " cannot-see"}`}
                // mousedown místo click: pole nesmí ztratit fokus, jinak by se nabídka zavřela dřív, než se jméno vloží
                onMouseDown={(e) => { e.preventDefault(); choose(option); }}
                onMouseEnter={() => setActive(i)}>
              <PersonAvatar person={option.person} size={28} />
              <span>
                <strong>@{option.person.username}</strong>
                {option.canSee
                  ? option.person.fullName && <small>{option.person.fullName}</small>
                  : <small className="mention-hidden"><EyeOff size={11} aria-hidden /> {t("mentions.cannot_see")}</small>}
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
