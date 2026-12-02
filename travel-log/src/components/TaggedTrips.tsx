import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { companionsApi, type TaggedTrip } from "../services/companionsApi";
import { coverPhoto } from "../utils/media";
import { API_URL } from "../config/api";
import TripCard from "./TripCard";
import PersonAvatar from "./PersonAvatar";
import "../styles/componentsStyles/TaggedTrips.scss";

// cesty přátel, na kterých mě označili jako spolucestujícího (na vlastním profilu)
const TaggedTrips: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState<TaggedTrip[]>([]);

  useEffect(() => {
    let ignore = false;
    companionsApi.tagged(token)
      .then((data) => { if (!ignore) setItems(data); })
      .catch(() => { /* sekce je doplněk, bez dat se nezobrazí */ });
    return () => { ignore = true; };
  }, [token]);

  if (items.length === 0) return null;
  return (
    <section className="card tagged-trips fade-in-up" aria-labelledby="tagged-trips-title">
      <header className="tagged-trips-head">
        <span className="tagged-trips-icon"><Users size={20} aria-hidden /></span>
        <div>
          <h2 id="tagged-trips-title">{t("companions.tagged_title")}</h2>
          <p>{t("companions.tagged_text")}</p>
        </div>
      </header>
      <ul className="tagged-trips-row">
        {items.map(({ owner, trip }) => {
          const cover = coverPhoto(trip.photos);
          return (
            <li key={trip.id}>
              <TripCard to={`/trips/${trip.id}`} isoCode={trip.country.isoCode} arrivalDate={trip.arrivalDate}
                        departureDate={trip.departureDate} photoCount={trip.photos.length} transportMode={trip.transportMode}
                        coverUrl={cover ? `${API_URL}${cover.url}` : null} />
              <Link to={`/users/${owner.id}`} className="tagged-trips-owner">
                <PersonAvatar person={owner} size={22} /> {t("companions.with_owner", { name: owner.username })}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default TaggedTrips;
