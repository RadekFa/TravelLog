import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext";
import LanguageSelect from "./LanguageSelect";
import type { ActivityAudience, ProfileVisibility } from "../services/socialApi";
import { Bell, Globe, Lock, Moon, Share2 } from "lucide-react";
import { effectiveAudience } from "../utils/activityAudience";
import "../styles/componentsStyles/Preferences.scss";

const Preferences = () => {
  const { settings, updateSettings } = useSettings();
  const { t } = useLanguage();
  // se všemi jde sdílet jen s veřejným profilem, se soukromým profilem aktivitu nevidí nikdo
  const isPublic = settings.profileVisibility === 'PUBLIC';
  const isPrivate = settings.profileVisibility === 'PRIVATE';
  const audience = effectiveAudience(settings.profileVisibility, settings.activityAudience);
  const audienceHint = isPrivate ? 'settings.audience_private_profile'
    : audience === 'ONLY_ME' ? 'settings.audience_only_me_hint'
    : !isPublic ? 'settings.audience_needs_public' : null;

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('settings.preferences')}</h2>
      <div className="preferences card">

      <div className="preference-item">
        <div className="pref-content">
          <span className="pref-icon tone-navy"><Bell size={17} /></span>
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
          <span className="pref-icon tone-navy"><Moon size={17} /></span>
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
          <span className="pref-icon tone-azure"><Globe size={17} /></span>
          <span id="language-label">{t('settings.language')}</span>
        </div>
        <LanguageSelect aria-labelledby="language-label" />
      </div>

      {/* soukromí profilu: kdo vidí mapu, statistiky a cesty */}
      <div className="preference-item language-select">
        <div className="pref-content">
          <span className="pref-icon tone-soft"><Lock size={17} /></span>
          <span id="visibility-label">{t('settings.visibility_label')}</span>
        </div>
        <select
          value={settings.profileVisibility}
          onChange={(e) => updateSettings({ profileVisibility: e.target.value as ProfileVisibility })}
          aria-labelledby="visibility-label"
        >
          {(['PUBLIC', 'FOLLOWERS', 'PRIVATE'] as const).map((value) => (
            <option key={value} value={value}>{t(`settings.visibility_${value}`)}</option>
          ))}
        </select>
      </div>

      {/* komu se v přehledu Aktivita zobrazí nové cesty a úspěchy */}
      <div className="preference-item language-select">
        <div className="pref-content">
          <span className="pref-icon tone-soft"><Share2 size={17} /></span>
          <span className="pref-text">
            <span id="audience-label">{t('settings.audience_label')}</span>
            {audienceHint && <small className="pref-hint">{t(audienceHint)}</small>}
          </span>
        </div>
        <select
          value={audience}
          onChange={(e) => updateSettings({ activityAudience: e.target.value as ActivityAudience })}
          aria-labelledby="audience-label"
        >
          <option value="ONLY_ME">{t('settings.audience_ONLY_ME')}</option>
          <option value="FOLLOWERS" disabled={isPrivate}>{t('settings.audience_FOLLOWERS')}</option>
          <option value="EVERYONE" disabled={!isPublic}>{t('settings.audience_EVERYONE')}</option>
        </select>
      </div>
      </div>
    </section>
  );
};

export default Preferences;