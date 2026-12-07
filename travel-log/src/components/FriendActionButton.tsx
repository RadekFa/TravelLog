import React, { useState } from "react";
import { Ban, Check, Clock, UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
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

// tlačítka podle vztahu: sledovat (u soukromého účtu žádost), zrušit žádost, přestat sledovat, schválit žádost o sledování mě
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

  const follow = () => run(() => socialApi.follow(token, person.id));
  const unfollow = () => run(() => socialApi.unfollow(token, person.id));

  // žádost o sledování mě: schválit nebo odmítnout (zobrazí se před vlastním tlačítkem sledování)
  const requestActions = person.followsMe === 'REQUESTED' && person.relation !== 'BLOCKED' && (
    <>
      <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => socialApi.approve(token, person.id))}>
        <Check size={16} /> {t('social.approve')}
      </button>
      <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => socialApi.removeFollower(token, person.id))}>
        {t('social.decline')}
      </button>
    </>
  );

  const main = (() => {
    switch (person.relation) {
      case 'NONE':
        return (
          <button className={`btn btn-sm ${requestActions ? 'btn-outline' : 'btn-primary'}`} disabled={busy} onClick={follow}>
            <UserPlus size={16} /> {t(person.followsMe === 'APPROVED' ? 'social.follow_back' : 'social.follow')}
          </button>
        );
      // žádost o sledování soukromého účtu čeká na schválení
      case 'REQUESTED':
        return (
          <>
            <span className="friend-action-status"><Clock size={16} /> {t('social.requested')}</span>
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={unfollow}>{t('social.cancel_request')}</button>
          </>
        );
      case 'FOLLOWING':
        return (
          <>
            <span className="friend-action-status" title={t('social.following_hint')}><UserCheck size={16} /> {t('social.following')}</span>
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={unfollow}>{t('social.unfollow')}</button>
          </>
        );
      case 'BLOCKED':
        return (
          <>
            <span className="friend-action-status"><Ban size={16} /> {t('blocking.blocked_label')}</span>
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => socialApi.unblock(token, person.id))}>
              {t('blocking.unblock')}
            </button>
          </>
        );
      // přátelé = sledujeme se navzájem; přestat sledovat nechá druhou stranu dál sledovat mě
      case 'FRIEND':
        if (!allowRemove) return <span className="friend-action-status friend"><Users size={16} /> {t('social.friends_label')}</span>;
        return (
          <>
            <span className="friend-action-status friend"><Users size={16} /> {t('social.friends_label')}</span>
            <ConfirmPopover
              message={t('social.unfollow_confirm', { name: person.username })} confirmLabel={t('social.unfollow')} cancelLabel={t('common.no')}
              align="end" onConfirm={unfollow}
              renderTrigger={(toggle, open) => (
                <button className="btn btn-outline btn-sm" onClick={toggle} aria-expanded={open} disabled={busy}
                        title={t('social.unfollow')} aria-label={t('social.unfollow')}>
                  <UserMinus size={16} />
                </button>
              )}
            />
          </>
        );
    }
  })();

  if (!requestActions && person.relation === 'FRIEND' && !allowRemove) return main;
  return <div className="friend-action-group">{requestActions}{main}</div>;
};

export default FriendActionButton;
