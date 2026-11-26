import React, { useState } from "react";
import { Check, Clock, UserCheck, UserMinus, UserPlus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useFriends } from "../context/FriendsContext";
import { useAlertToast } from "../context/AlertToastContext";
import { socialApi, type Person } from "../services/socialApi";
import "../styles/componentsStyles/FriendActionButton.scss";

interface Props {
  person: Person;
  // vrací osobu s novým vztahem po provedené akci
  onChange: (person: Person) => void;
  // u přátel nabídne odebrání (na profilu a v seznamu přátel)
  allowRemove?: boolean;
}

// tlačítka podle vztahu k cestovateli: přidat, zrušit žádost, přijmout/odmítnout, odebrat z přátel
const FriendActionButton: React.FC<Props> = ({ person, onChange, allowRemove = false }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { refreshIncoming } = useFriends();
  const { showAlert } = useAlertToast();
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const run = async (action: () => Promise<Person>) => {
    setBusy(true);
    try {
      onChange(await action());
      refreshIncoming();
    } catch (error) {
      console.error("Friend action failed:", error);
      showAlert(t('social.action_failed'), 'error');
    } finally {
      setBusy(false);
      setConfirmRemove(false);
    }
  };

  const withoutRelation = (): Person => ({ ...person, relation: 'NONE', requestId: null });

  switch (person.relation) {
    case 'NONE':
      return (
        <button className="friend-action primary" disabled={busy} onClick={() => run(() => socialApi.sendRequest(token, person.id))}>
          <UserPlus size={16} /> {t('social.add_friend')}
        </button>
      );

    case 'REQUEST_SENT':
      return (
        <div className="friend-action-group">
          <span className="friend-action-status"><Clock size={16} /> {t('social.request_sent')}</span>
          <button
            className="friend-action subtle"
            disabled={busy}
            onClick={() => run(async () => { await socialApi.deleteRequest(token, person.requestId!); return withoutRelation(); })}
          >
            {t('social.cancel_request')}
          </button>
        </div>
      );

    case 'REQUEST_RECEIVED':
      return (
        <div className="friend-action-group">
          <button className="friend-action primary" disabled={busy} onClick={() => run(() => socialApi.acceptRequest(token, person.requestId!))}>
            <Check size={16} /> {t('social.accept')}
          </button>
          <button
            className="friend-action subtle"
            disabled={busy}
            onClick={() => run(async () => { await socialApi.deleteRequest(token, person.requestId!); return withoutRelation(); })}
          >
            <X size={16} /> {t('social.decline')}
          </button>
        </div>
      );

    case 'FRIEND':
      if (!allowRemove) {
        return <span className="friend-action-status friend"><UserCheck size={16} /> {t('social.friends_label')}</span>;
      }
      return confirmRemove ? (
        <div className="friend-action-group">
          <span className="friend-action-status">{t('social.remove_confirm', { name: person.username })}</span>
          <button
            className="friend-action danger"
            disabled={busy}
            onClick={() => run(async () => { await socialApi.removeFriend(token, person.id); return withoutRelation(); })}
          >
            {t('social.yes')}
          </button>
          <button className="friend-action subtle" onClick={() => setConfirmRemove(false)}>{t('social.no')}</button>
        </div>
      ) : (
        <div className="friend-action-group">
          <span className="friend-action-status friend"><UserCheck size={16} /> {t('social.friends_label')}</span>
          <button className="friend-action subtle" onClick={() => setConfirmRemove(true)} title={t('social.remove_friend')} aria-label={t('social.remove_friend')}>
            <UserMinus size={16} />
          </button>
        </div>
      );
  }
};

export default FriendActionButton;
