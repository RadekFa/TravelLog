import React from 'react';
import { House } from 'lucide-react';
import CountryPicker from './CountryPicker';
import { useSettings } from '../context/SettingsContext';
import { useLanguage } from '../context/LanguageContext';
import { countryFlag } from '../utils/countryAssets';

// domovská země: na mapě se vyznačí a u států se počítá vzdálenost od domova
const HomeCountrySetting: React.FC = () => {
  const { settings, updateSettings } = useSettings();
  const { t } = useLanguage();
  const home = settings.homeCountry;

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('home.settings_title')}</h2>
      <div className="card home-country-setting">
        {home ? (
          <div className="home-country-current">
            <span className="pref-icon tone-navy"><House size={17} /></span>
            <img src={countryFlag(home)} alt="" />
            <strong>{t(`countries.${home}`)}</strong>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => updateSettings({ homeCountry: null })}>
              {t('common.remove')}
            </button>
          </div>
        ) : (
          <p className="home-country-hint">{t('home.settings_hint')}</p>
        )}
        <CountryPicker onSelect={(code) => updateSettings({ homeCountry: code })}
                       placeholder={home ? t('home.change_placeholder') : t('home.pick_placeholder')} />
      </div>
    </section>
  );
};

export default HomeCountrySetting;
