import React from "react";
import { Link } from "react-router-dom";
import { Check, House, Plane, UserPlus } from "lucide-react";
import CountryPicker from "./CountryPicker";
import { useLanguage } from "../context/LanguageContext";
import "../styles/componentsStyles/HomeOnboarding.scss";

interface Props {
  name: string;
  hasHome: boolean;
  onPickHome: (code: string) => void;
  onAddTrip: () => void;
}

// první kroky nového cestovatele: domovská země, první cesta a koho sledovat
const HomeOnboarding: React.FC<Props> = ({ name, hasHome, onPickHome, onAddTrip }) => {
  const { t } = useLanguage();
  const doneCount = hasHome ? 1 : 0;

  return (
    <section className="card home-onboarding fade-in-up" aria-labelledby="home-onboarding-title">
      <div className="home-onboarding-intro">
        <span className="home-onboarding-eyebrow">{t("onboarding.eyebrow", { done: doneCount, total: 3 })}</span>
        <h2 id="home-onboarding-title">{t("onboarding.title", { name })}</h2>
        <p>{t("onboarding.text")}</p>
      </div>
      <ol className="home-onboarding-steps">
        <li className={hasHome ? "done" : ""}>
          <span className="step-icon">{hasHome ? <Check size={18} strokeWidth={3} /> : <House size={18} />}</span>
          <div className="step-body">
            <strong>{t("onboarding.home_title")}</strong>
            {hasHome ? <span>{t("onboarding.home_done")}</span> : (
              <div className="step-picker">
                <CountryPicker onSelect={onPickHome} placeholder={t("home.pick_placeholder")} />
              </div>
            )}
          </div>
        </li>
        <li className="primary">
          <span className="step-icon"><Plane size={18} /></span>
          <div className="step-body">
            <strong>{t("onboarding.trip_title")}</strong>
            <span>{t("onboarding.trip_text")}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onAddTrip}>{t("main_page.add_trip")}</button>
        </li>
        <li>
          <span className="step-icon"><UserPlus size={18} /></span>
          <div className="step-body">
            <strong>{t("onboarding.people_title")}</strong>
            <span>{t("onboarding.people_text")}</span>
          </div>
          <Link to="/friends?tab=find" className="btn btn-secondary btn-sm">{t("onboarding.people_cta")}</Link>
        </li>
      </ol>
    </section>
  );
};

export default HomeOnboarding;
