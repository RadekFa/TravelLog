import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext";
import "../styles/componentsStyles/TravelGoalSetting.scss";
import { TOTAL_COUNTRIES } from '../services/countriesApi';

const TravelGoalSetting = () => {
  const { settings, updateSettings } = useSettings();
  const { t } = useLanguage();

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('settings.goal_title')}</h2>
      <div className="travel-goal-setting card">
      <p className="subtitle">{t('settings.goal_subtitle')}</p>

      <div className="slider-grid">
        <input
          className="target-setter"
          type="range"
          min={1}
          max={TOTAL_COUNTRIES}
          value={settings.travelGoal}
          onChange={(e) => updateSettings({ travelGoal: Number(e.target.value) })}
          aria-label={t('settings.goal_slider_label')}
          style={{
            "--value": settings.travelGoal,
            "--min": 1,
            "--max": TOTAL_COUNTRIES,
          } as React.CSSProperties}
        />
        <p className="goal-value">{settings.travelGoal}</p>
      </div>
      </div>
    </section>
  );
};

export default TravelGoalSetting;