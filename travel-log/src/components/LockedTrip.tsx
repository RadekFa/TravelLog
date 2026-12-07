import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { socialApi, type Person } from "../services/socialApi";
import FriendActionButton from "./FriendActionButton";
import PersonAvatar from "./PersonAvatar";
import PageHeader from "./PageHeader";
import { EmptyState, LoadingState } from "./StateMessage";
import "../styles/componentsStyles/LockedTrip.scss";

// cizí cesta, kterou přihlášený nesmí vidět (např. otevřená z označení v komentáři):
// kdo ji sdílí, že jeho profil (zatím) nesleduje a tlačítko Sledovat; cesta se ukáže, až se budou sledovat navzájem
const LockedTrip: React.FC<{ tripId: number }> = ({ tripId }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [owner, setOwner] = useState<Person | null | undefined>(undefined);

  useEffect(() => {
    let ignore = false;
    socialApi.tripOwner(token, tripId)
      .then((person) => { if (!ignore) setOwner(person); })
      .catch(() => { if (!ignore) setOwner(null); });
    return () => { ignore = true; };
  }, [token, tripId]);

  if (owner === undefined) return <div className="page"><LoadingState text={t("trip_detail.loading")} className="fullscreen" /></div>;
  if (owner === null) {
    return (
      <div className="page">
        <PageHeader title={t("trip_detail.page_title")} back fallback="/friends" />
        <EmptyState icon={<Lock size={26} />} text={t("trip_detail.not_found")} />
      </div>
    );
  }

  // už o sledování požádal(a): čeká se na schválení
  const following = owner.relation === "REQUESTED";
  return (
    <div className="locked-trip-page">
      <section className="card locked-trip fade-in-up">
        <span className="locked-trip-icon"><Lock size={26} aria-hidden /></span>
        <Link to={`/users/${owner.id}`} className="locked-trip-owner">
          <PersonAvatar person={owner} size={56} />
          <strong>@{owner.username}</strong>
        </Link>
        <h1>{t(following ? "locked_trip.title_following" : "locked_trip.title")}</h1>
        <p>{t(following ? "locked_trip.text_following" : "locked_trip.text", { name: owner.username })}</p>
        <FriendActionButton person={owner} onChange={setOwner} />
      </section>
    </div>
  );
};

export default LockedTrip;
