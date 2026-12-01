import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Coins, Gift, RotateCw, Target, type LucideIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { REWARDS_CHANGED, rewardsApi, type RewardsOverview } from "../services/rewardsApi";
import "../styles/componentsStyles/RewardsCard.scss";

type TileState = "ready" | "done" | "waiting";

const Tile: React.FC<{ icon: LucideIcon; title: string; status: string; state: TileState; index: number }> = ({ icon: Icon, title, status, state, index }) => (
  <li className={`rewards-tile ${state}`} style={{ animationDelay: `${index * 0.06}s` }}>
    <span className="rewards-tile-icon">{state === "done" ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}</span>
    <span className="rewards-tile-text">
      <strong>{title}</strong>
      <span>{status}</span>
    </span>
  </li>
);

// dnešní odměny na hlavní stránce: co je dnes k vyzvednutí (denní odměna, kolo štěstí, úkoly) a odkaz do Odměn
const RewardsCard: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const [overview, setOverview] = useState<RewardsOverview | null>(null);

  useEffect(() => {
    let ignore = false;
    const load = () => rewardsApi.overview(token)
      .then((data) => { if (!ignore) setOverview(data); })
      .catch(() => { /* karta je doplněk, bez dat se nezobrazí */ });
    load();
    window.addEventListener(REWARDS_CHANGED, load);
    return () => {
      ignore = true;
      window.removeEventListener(REWARDS_CHANGED, load);
    };
  }, [token]);

  if (!overview) return null;
  const { checkin, wheel, quests, balance, claimable } = overview;
  const claimedQuests = quests.filter((q) => q.claimed).length;
  const questReady = quests.some((q) => q.completed && !q.claimed) || (overview.questBonus.available && !overview.questBonus.claimed);
  const allDone = !claimable && checkin.claimedToday && wheel.spinsLeft === 0 && claimedQuests === quests.length;

  return (
    <section className={`card rewards-card fade-in-up${claimable ? " claimable" : ""}`} aria-labelledby="rewards-card-title">
      <div className="rewards-card-head">
        <span className="rewards-card-coin"><Coins size={22} aria-hidden /></span>
        <div>
          <h2 id="rewards-card-title">{t("rewards_card.title")}</h2>
          <p>{t(allDone ? "rewards_card.all_done" : claimable ? "rewards_card.text_claimable" : "rewards_card.text")}</p>
        </div>
        <span className="rewards-card-balance" aria-label={plural("rewards.miles", balance)}>
          {balance.toLocaleString(lang)} <small>{t("rewards_card.miles_short")}</small>
        </span>
      </div>
      <ul className="rewards-tiles">
        <Tile index={0} icon={Gift} title={t("rewards.checkin_title")} state={checkin.claimedToday ? "done" : "ready"}
              status={checkin.claimedToday ? t("rewards_card.checkin_done")
                : t("rewards_card.checkin_ready", { miles: plural("rewards.miles", checkin.rewards[checkin.day - 1] ?? 0) })} />
        <Tile index={1} icon={RotateCw} title={t("rewards.wheel_title")} state={wheel.spinsLeft > 0 ? "ready" : "done"}
              status={wheel.spinsLeft > 0 ? plural("rewards_card.spins", wheel.spinsLeft) : t("rewards_card.wheel_done")} />
        <Tile index={2} icon={Target} title={t("rewards.quests_title")}
              state={questReady ? "ready" : claimedQuests === quests.length ? "done" : "waiting"}
              status={questReady ? t("rewards_card.quests_ready")
                : t("rewards_card.quests_progress", { done: claimedQuests, total: quests.length })} />
      </ul>
      <Link to="/rewards" className={`btn btn-sm ${claimable ? "btn-primary" : "btn-secondary"} rewards-card-cta`}>
        {t(claimable ? "rewards_card.cta_claim" : "rewards_card.cta")} <ChevronRight size={16} aria-hidden />
      </Link>
    </section>
  );
};

export default RewardsCard;
