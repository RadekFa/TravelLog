import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext";
import LanguageSelect from "./LanguageSelect";
import type { ProfileVisibility } from "../services/socialApi";
import { Bell, Globe, Lock, Moon } from "lucide-react";
import "../styles/componentsStyles/Preferences.scss";

const Preferences = () => {
  const { settings, updateSettings } = useSettings();
  const { t } = useLanguage();

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('settings.preferences')}</h2>
      <div className="preferences card">

      <div className="preference-item">
        <div className="pref-content">
          <span className="pref-icon tint-red"><Bell size={17} /></span>
          <span>{t('settings.notifications')}</span>
        </div>
        <label className="switch">
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={() => updateSettings({ notificationsEnabled: !settings.notificationsEnabled })}
            aria-label={t('settings.notifications_toggle')}
          />
          <span className="slider" />
        </label>
      </div>

      <div className="preference-item">
        <div className="pref-content">
          <span className="pref-icon tint-indigo"><Moon size={17} /></span>
          <span>{t('settings.dark_mode')}</span>
        </div>
        <label className="switch">
          <input
            type="checkbox"
            checked={settings.darkModeEnabled}
            onChange={() => updateSettings({ darkModeEnabled: !settings.darkModeEnabled })}
            aria-label={t('settings.dark_mode_toggle')}
          />
          <span className="slider" />
        </label>
      </div>

      <div className="preference-item language-select">
        <div className="pref-content">
          <span className="pref-icon tint-blue"><Globe size={17} /></span>
          <span id="language-label">{t('settings.language')}</span>
        </div>
        <LanguageSelect aria-labelledby="language-label" />
      </div>

      {/* soukromí profilu: kdo vidí mapu, statistiky a cesty */}
      <div className="preference-item language-select">
        <div className="pref-content">
          <span className="pref-icon tint-green"><Lock size={17} /></span>
          <span id="visibility-label">{t('settings.visibility_label')}</span>
        </div>
        <select
          value={settings.profileVisibility}
          onChange={(e) => updateSettings({ profileVisibility: e.target.value as ProfileVisibility })}
          aria-labelledby="visibility-label"
        >
          {(['PUBLIC', 'FRIENDS', 'PRIVATE'] as const).map((value) => (
            <option key={value} value={value}>{t(`settings.visibility_${value}`)}</option>
          ))}
        </select>
      </div>
      </div>
    </section>
  );
};

export default Preferences;