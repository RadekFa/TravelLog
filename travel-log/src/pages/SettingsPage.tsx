import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

import { LogOut } from "lucide-react";
import BottomMenu from "../components/BottomMenu";
import PageHeader from "../components/PageHeader";
import TravelGoalSetting from "../components/TravelGoalSetting";
import Preferences from "../components/Preferences";
import HomeCountrySetting from "../components/HomeCountrySetting";
import CelebrationSetting from "../components/CelebrationSetting";
import About from "../components/About";
import AccountSettings from "../components/AccountSettings";

import BlockedUsers from "../components/BlockedUsers";
import "../styles/pagesStyles/SettingsPage.scss";

const SettingsPage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { t } = useLanguage();

  const handleSignOut = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="settings-page">
      <div className="page settings-layout">
        {/* zpět tam, odkud uživatel do nastavení přišel (např. z Aktivity), jinak na profil */}
        <PageHeader title={t('settings.title')} back fallback="/profile" />

        <TravelGoalSetting />
        <Preferences />
        <HomeCountrySetting />
        <CelebrationSetting />
        <BlockedUsers />
        <AccountSettings />
        <About />

        <button type="button" className="btn btn-danger btn-lg btn-block sign-out-button" onClick={handleSignOut}>
          <LogOut size={18} /> {t('settings.sign_out')}
        </button>
      </div>

      <BottomMenu />
    </div>
  );
};

export default SettingsPage;
