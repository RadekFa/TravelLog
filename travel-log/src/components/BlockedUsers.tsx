import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { socialApi, type Person } from "../services/socialApi";
import PersonAvatar from "./PersonAvatar";

// seznam zablokovaných cestovatelů v nastavení s možností odblokovat
const BlockedUsers: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    socialApi.blocked(token)
      .then((list) => { if (!ignore) setPeople(list); })
      .catch(() => { if (!ignore) setPeople([]); });
    return () => { ignore = true; };
  }, [token]);

  const unblock = async (person: Person) => {
    setBusyId(person.id);
    try {
      await socialApi.unblock(token, person.id);
      setPeople((list) => (list ?? []).filter((p) => p.id !== person.id));
      showAlert(t('blocking.unblocked', { name: person.username }), 'success');
    } catch {
      showAlert(t('social.action_failed'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('blocking.title')}</h2>
      <div className="card blocked-users">
        {people === null ? null : people.length === 0 ? (
          <p className="empty-hint with-icon"><Ban size={16} aria-hidden /> {t('blocking.empty')}</p>
        ) : (
          <ul>
            {people.map((person) => (
              <li key={person.id}>
                <Link to={`/users/${person.id}`} className="blocked-person">
                  <PersonAvatar person={person} size={36} />
                  <span>{person.username}</span>
                </Link>
                <button type="button" className="btn btn-sm btn-ghost" disabled={busyId === person.id} onClick={() => unblock(person)}>
                  {t('blocking.unblock')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default BlockedUsers;
