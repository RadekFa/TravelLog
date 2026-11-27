import React, { useState } from 'react';
import { PartyPopper, Plane, Shuffle, Smile, Sparkles, Stamp, type LucideIcon } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { celebrate, getCelebrationChoice, setCelebrationChoice, type CelebrationChoice } from '../utils/celebrations';

const OPTIONS: { key: CelebrationChoice; icon: LucideIcon }[] = [
  { key: 'random', icon: Shuffle },
  { key: 'confetti', icon: PartyPopper },
  { key: 'planes', icon: Plane },
  { key: 'fireworks', icon: Sparkles },
  { key: 'emoji', icon: Smile },
  { key: 'stamp', icon: Stamp },
];

// výběr oslavy po uložení cesty; kliknutím se oslava rovnou předvede
const CelebrationSetting: React.FC = () => {
  const { t, lang } = useLanguage();
  const [choice, setChoice] = useState<CelebrationChoice>(getCelebrationChoice);

  const select = (key: CelebrationChoice) => {
    setChoice(key);
    setCelebrationChoice(key);
    celebrate({
      country: t('countries.it'),
      label: t('add_trip.stamp_label'),
      date: new Date().toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }),
    }, key);
  };

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('celebration.title')}</h2>
      <div className="card celebration-setting">
        <p className="celebration-hint">{t('celebration.hint')}</p>
        <div className="celebration-options" role="radiogroup" aria-label={t('celebration.title')}>
          {OPTIONS.map(({ key, icon: Icon }) => (
            <button key={key} type="button" role="radio" aria-checked={choice === key}
                    className={`choice-tile${choice === key ? ' selected' : ''}`} onClick={() => select(key)}>
              <span className="choice-icon"><Icon size={22} /></span>
              <span>{t(`celebration.${key}`)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CelebrationSetting;
