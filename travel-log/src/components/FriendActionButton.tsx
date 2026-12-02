import React, { useState } from "react";
import { Ban, UserCheck, UserMinus, UserPlus, Users, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useFriends } from "../context/FriendsContext";
import { useAlertToast } from "../context/AlertToastContext";
import ConfirmPopover from "./ConfirmPopover";
import { socialApi, type Person } from "../services/socialApi";
import "../styles/componentsStyles/FriendActionButton.scss";

interface Props {
  person: Person;
  // vrací osobu s novým vztahem po provedené akci
  onChange: (person: Person) => void;
  // u přátel nabídne „přestat sledovat“ (na profilu a v seznamu přátel)
  allowRemove?: boolean;
}

// tlačítka podle vztahu: sledovat, přestat sledovat, sledovat zpět (vzájemné sledování = přátelé), odebrat sledujícího
const FriendActionButton: React.FC<Props> = ({ person, onChange, allowRemove = false }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { refreshIncoming } = useFriends();
  const { showAlert } = useAlertToast();
  const [busy, setBusy] = useState(false);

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
    }
  };

  const unfollow = () => run(() => socialApi.removeFriend(token, person.id));
  const removeFollower = () => run(() => socialApi.removeFollower(token, person.id));

  switch (person.relation) {
    case 'NONE':
      return (
        <button className="friend-action primary" disabled={busy} onClick={() => run(() => socialApi.sendRequest(token, person.id))}>
          <UserPlus size={16} /> {t('social.follow')}
        </button>
      );

    // sleduji jednostranně: přátelé budeme, až mě bude sledovat zpět
    case 'REQUEST_SENT':
      return (
        <div className="friend-action-group">
          <span className="friend-action-status" title={t('social.following_hint')}><UserCheck size={16} /> {t('social.following')}</span>
          <button className="friend-action subtle" disabled={busy} onClick={unfollow}>{t('social.unfollow')}</button>
        </div>
      );

    // sleduje mě: sledováním zpět budeme přátelé
    case 'REQUEST_RECEIVED':
      return (
        <div className="friend-action-group">
          <button className="friend-action primary" disabled={busy} onClick={() => run(() => socialApi.acceptRequest(token, person.requestId!))}>
            <UserPlus size={16} /> {t('social.follow_back')}
          </button>
          <button className="friend-action subtle" disabled={busy} onClick={removeFollower} title={t('social.remove_follower')}
                  aria-label={t('social.remove_follower')}>
            <X size={16} />
          </button>
        </div>
      );

    case 'BLOCKED':
      return (
        <div className="friend-action-group">
          <span className="friend-action-status"><Ban size={16} /> {t('blocking.blocked_label')}</span>
          <button className="friend-action subtle" disabled={busy} onClick={() => run(() => socialApi.unblock(token, person.id))}>
            {t('blocking.unblock')}
          </button>
        </div>
      );

    // vzájemné sledování = přátelé; přestat sledovat nechá druhou stranu dál sledovat mě
    case 'FRIEND':
      if (!allowRemove) {
        return <span className="friend-action-status friend"><Users size={16} /> {t('social.friends_label')}</span>;
      }
      return (
        <div className="friend-action-group">
          <span className="friend-action-status friend"><Users size={16} /> {t('social.friends_label')}</span>
          <ConfirmPopover
            message={t('social.unfollow_confirm', { name: person.username })} confirmLabel={t('social.unfollow')} cancelLabel={t('social.no')}
            align="end" onConfirm={unfollow}
            renderTrigger={(toggle, open) => (
              <button className="friend-action subtle" onClick={toggle} aria-expanded={open} disabled={busy}
                      title={t('social.unfollow')} aria-label={t('social.unfollow')}>
                <UserMinus size={16} />
              </button>
            )}
          />
        </div>
      );
  }
};

export default FriendActionButton;
