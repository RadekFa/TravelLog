import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Armchair, BedDouble, Camera, Check, Coins, Copy, Flame, Gamepad2, Gift, Heart, Info, MessageCircle, NotebookPen, Plane,
  RotateCw, ShieldCheck, Smartphone, Sparkles, Target, type LucideIcon,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import { ErrorState, LoadingState } from "../components/StateMessage";
import SectionTabs from "../components/SectionTabs";
import ConfirmPopover from "../components/ConfirmPopover";
import LuckyWheel from "../components/LuckyWheel";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { notifyRewardsChanged, rewardsApi, type RewardsOverview } from "../services/rewardsApi";
import "../styles/pagesStyles/RewardsPage.scss";

// denní úkoly: ikona a místo v aplikaci, kde se plní
const QUEST_UI: Record<string, { icon: LucideIcon; to: string }> = {
  like_trip: { icon: Heart, to: "/friends" },
  comment: { icon: MessageCircle, to: "/friends" },
  quiz: { icon: Gamepad2, to: "/quiz" },
  diary: { icon: NotebookPen, to: "/profile" },
  wishlist: { icon: Sparkles, to: "/countries" },
  photo: { icon: Camera, to: "/profile" },
};

const SHOP_ICONS: Record<string, LucideIcon> = {
  esim_1gb: Smartphone, flight_5: Plane, flight_10: Plane, insurance_15: ShieldCheck, hotel_10: BedDouble,
  lounge: Armchair, extra_spin: RotateCw,
};

// stránka Odměny: míle za pravidelné návštěvy a obchod, kde se za ně dají získat odměny
const RewardsPage: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const [data, setData] = useState<RewardsOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    rewardsApi.overview(token)
      .then((result) => { if (!ignore) setData(result); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, attempt]);

  // akce vrací nový stav stránky; štítek mílí v horní liště se obnoví
  const run = async (action: () => Promise<RewardsOverview>, success?: (result: RewardsOverview) => string) => {
    setBusy(true);
    try {
      const result = await action();
      setData(result);
      notifyRewardsChanged();
      if (success) showAlert(success(result), "success");
    } catch {
      showAlert(t("social.action_failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  // záložky a hlavička stojí i během načítání, aby po načtení obsah neposkočil
  if (failed || !data) {
    return (
      <div className="rewards-page">
        <div className="page rewards-layout">
          <SectionTabs section="game" />
          <PageHeader title={t("rewards.title")} subtitle={t("rewards.subtitle")} />
          {failed ? <ErrorState onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} /> : <LoadingState />}
        </div>
      </div>
    );
  }

  const { checkin, wheel, quests, questBonus, shop, purchases } = data;
  const miles = (count: number) => plural("rewards.miles", count);

  return (
    <div className="rewards-page">
      <div className="page rewards-layout">
        <SectionTabs section="game" />
        <PageHeader title={t("rewards.title")} subtitle={t("rewards.subtitle")} />

        <section className="rewards-hero">
          <div>
            <span className="rewards-hero-label">{t("rewards.balance")}</span>
            <strong className="rewards-balance"><Coins size={30} aria-hidden /> {data.balance.toLocaleString(lang)}</strong>
            <span className="rewards-hero-unit">{t("rewards.miles_unit")}</span>
          </div>
          {checkin.streak > 0 && (
            <span className="rewards-streak"><Flame size={16} aria-hidden /> {plural("rewards.streak", checkin.streak)}</span>
          )}
        </section>

        {/* denní odměna se sérií */}
        <section className="card rewards-section">
          <header className="rewards-section-head">
            <h2><Gift size={20} aria-hidden /> {t("rewards.checkin_title")}</h2>
            <p>{t("rewards.checkin_text")}</p>
          </header>
          <ol className="checkin-days">
            {checkin.rewards.map((amount, i) => {
              const day = i + 1;
              const done = checkin.claimedToday ? day <= checkin.day : day < checkin.day;
              const today = day === checkin.day;
              return (
                <li key={day} className={`${done ? "done" : ""}${today ? " today" : ""}`}>
                  <span className="checkin-day-label">{t("rewards.day", { day })}</span>
                  <span className="checkin-day-icon">{done ? <Check size={18} strokeWidth={3} /> : <Coins size={18} />}</span>
                  <strong>+{amount}</strong>
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn btn-primary btn-lg rewards-claim" disabled={busy || checkin.claimedToday}
                  onClick={() => run(() => rewardsApi.checkin(token),
                    (r) => t("rewards.checkin_toast", { miles: miles(r.checkin.rewards[r.checkin.day - 1]) }))}>
            {checkin.claimedToday ? t("rewards.checkin_done") : t("rewards.checkin_claim", { miles: miles(checkin.rewards[checkin.day - 1]) })}
          </button>
        </section>

        <div className="rewards-columns">
          {/* kolo štěstí */}
          <section className="card rewards-section rewards-wheel">
            <header className="rewards-section-head">
              <h2><RotateCw size={20} aria-hidden /> {t("rewards.wheel_title")}</h2>
              <p>{t("rewards.wheel_text")}</p>
            </header>
            <LuckyWheel
              segments={wheel.segments}
              spinsLeft={wheel.spinsLeft}
              onSpin={async () => {
                const result = await rewardsApi.spin(token);
                // stav se ukáže až po dotočení kola
                window.setTimeout(() => { setData(result.overview); notifyRewardsChanged(); }, 4300);
                return result.segment;
              }}
              onFinished={(segment) => {
                const amount = wheel.segments[segment];
                showAlert(amount > 0 ? t("rewards.wheel_won", { miles: miles(amount) }) : t("rewards.wheel_nothing"), amount > 0 ? "success" : "error");
              }}
            />
          </section>

          {/* denní úkoly */}
          <section className="card rewards-section">
            <header className="rewards-section-head">
              <h2><Target size={20} aria-hidden /> {t("rewards.quests_title")}</h2>
              <p>{t("rewards.quests_text")}</p>
            </header>
            <ul className="daily-quests">
              {quests.map((quest) => {
                const ui = QUEST_UI[quest.code] ?? { icon: Target, to: "/map" };
                const Icon = ui.icon;
                return (
                  <li key={quest.code} className={quest.claimed ? "claimed" : quest.completed ? "completed" : undefined}>
                    <span className="quest-icon">{quest.claimed ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}</span>
                    <span className="quest-text">
                      <strong>{t(`rewards.quest_${quest.code}`)}</strong>
                      <small>{quest.progress}/{quest.target} · +{quest.reward}</small>
                    </span>
                    {quest.claimed ? (
                      <span className="quest-done">{t("rewards.quest_claimed")}</span>
                    ) : quest.completed ? (
                      <button type="button" className="btn btn-sm btn-primary" disabled={busy}
                              onClick={() => run(() => rewardsApi.claimQuest(token, quest.code), () => t("rewards.quest_toast", { miles: miles(quest.reward) }))}>
                        {t("rewards.claim", { amount: quest.reward })}
                      </button>
                    ) : (
                      <Link to={ui.to} className="btn btn-sm btn-ghost">{t("rewards.quest_go")}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className={`quest-bonus${questBonus.claimed ? " claimed" : ""}`}>
              <span>{t("rewards.bonus_text", { miles: miles(questBonus.reward) })}</span>
              {questBonus.claimed ? <span className="quest-done"><Check size={14} strokeWidth={3} /> {t("rewards.quest_claimed")}</span> : (
                <button type="button" className="btn btn-sm btn-primary" disabled={busy || !questBonus.available}
                        onClick={() => run(() => rewardsApi.claimBonus(token), () => t("rewards.quest_toast", { miles: miles(questBonus.reward) }))}>
                  {t("rewards.claim", { amount: questBonus.reward })}
                </button>
              )}
            </div>
          </section>
        </div>

        {/* obchod */}
        <section className="rewards-shop">
          <div className="section-title"><h2>{t("rewards.shop_title")}</h2></div>
          <p className="rewards-demo"><Info size={15} aria-hidden /> {t("rewards.demo_note")}</p>
          <div className="shop-grid">
            {shop.map((item) => {
              const Icon = SHOP_ICONS[item.code] ?? Gift;
              const missing = item.cost - data.balance;
              return (
                <article key={item.code} className={`card shop-item kind-${item.kind.toLowerCase()}`}>
                  <span className="shop-icon"><Icon size={24} aria-hidden /></span>
                  <h3>{t(`rewards.shop_${item.code}`)}</h3>
                  <p>{t(`rewards.shop_${item.code}_text`)}</p>
                  <span className="shop-cost"><Coins size={15} aria-hidden /> {item.cost.toLocaleString(lang)}</span>
                  {missing > 0 ? (
                    <button type="button" className="btn btn-sm btn-ghost" disabled>{t("rewards.shop_missing", { miles: miles(missing) })}</button>
                  ) : (
                    <ConfirmPopover
                      message={t("rewards.shop_confirm", { name: t(`rewards.shop_${item.code}`), miles: miles(item.cost) })}
                      confirmLabel={t("rewards.shop_buy")} cancelLabel={t("trip_detail.no")} danger={false}
                      onConfirm={() => run(() => rewardsApi.buy(token, item.code), () => t("rewards.shop_toast", { name: t(`rewards.shop_${item.code}`) }))}
                      renderTrigger={(toggle, open) => (
                        <button type="button" className="btn btn-sm btn-primary" onClick={toggle} aria-expanded={open} disabled={busy}>
                          {t("rewards.shop_buy")}
                        </button>
                      )}
                    />
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* zakoupené kupony */}
        {purchases.length > 0 && (
          <section className="card rewards-section">
            <header className="rewards-section-head"><h2><Gift size={20} aria-hidden /> {t("rewards.vouchers_title")}</h2></header>
            <ul className="vouchers">
              {purchases.map((purchase) => (
                <li key={purchase.id}>
                  <span className="shop-icon small">{React.createElement(SHOP_ICONS[purchase.code] ?? Gift, { size: 18 })}</span>
                  <span className="voucher-text">
                    <strong>{t(`rewards.shop_${purchase.code}`)}</strong>
                    <small>{t("rewards.valid_until", { date: new Date(purchase.validUntil).toLocaleDateString(lang) })}</small>
                  </span>
                  <code>{purchase.voucherCode}</code>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={t("rewards.copy")}
                          onClick={() => {
                            navigator.clipboard?.writeText(purchase.voucherCode).catch(() => {});
                            showAlert(t("rewards.copied"), "success");
                          }}>
                    <Copy size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};

export default RewardsPage;
