import React from "react";
import { useSettings } from "../context/SettingsContext";
import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES } from "../utils/language";

type Props = React.SelectHTMLAttributes<HTMLSelectElement>;

// výběr jazyka aplikace; u přihlášeného uživatele se volba uloží do jeho nastavení
const LanguageSelect: React.FC<Props> = (props) => {
  const { settings, updateSettings } = useSettings();

  return (
    <select
      {...props}
      value={settings.language}
      onChange={(e) => updateSettings({ language: e.target.value })}
    >
      {SUPPORTED_LANGUAGES.map((code) => (
        <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>
      ))}
    </select>
  );
};

export default LanguageSelect;
