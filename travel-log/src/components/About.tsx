import { useLanguage } from "../context/LanguageContext";
import { CircleHelp, Info } from "lucide-react";
import "../styles/componentsStyles/About.scss";

const About = () => {
  const { t } = useLanguage();

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('settings.about_title')}</h2>
      <div className="about card">

      <div className="about-item">
        <div className="about-content">
          <span className="pref-icon tint-teal"><Info size={17} /></span>
          <span>{t('settings.about_app')}</span>
        </div>
      </div>

      <div className="about-item" id="help-support">
        <div className="about-content">
          <span className="pref-icon tint-orange"><CircleHelp size={17} /></span>
          <span>{t('settings.help')}</span>
        </div>
      </div>
      </div>
    </section>
  );
};

export default About;