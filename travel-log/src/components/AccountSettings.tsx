import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { accountApi, ApiError, type Account } from "../services/adminApi";
import { ErrorState } from "./StateMessage";
import "../styles/componentsStyles/AccountSettings.scss";

// stejné pravidlo jako na backendu (@StrongPassword) a při registraci
const isStrongPassword = (password: string) => password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password);

// správa vlastního účtu: profil, změna hesla a zrušení účtu
const AccountSettings: React.FC = () => {
  const { token, updateUser, logout } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const navigate = useNavigate();

  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState({ fullName: "", username: "", birthDate: "" });
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [deletePassword, setDeletePassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    accountApi.get(token)
      .then((data) => {
        if (ignore) return;
        setAccount(data);
        setProfile({ fullName: data.fullName ?? "", username: data.username, birthDate: data.birthDate ?? "" });
      })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, attempt]);

  if (failed) return <ErrorState onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />;
  if (!account) return null;

  const run = async (action: () => Promise<void>, failure: (error: unknown) => string) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      console.error("Account action failed:", error);
      showAlert(failure(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const updated = await accountApi.updateProfile(token, {
        fullName: profile.fullName.trim(),
        username: profile.username.trim(),
        birthDate: profile.birthDate || null,
      });
      setAccount(updated);
      updateUser({ username: updated.username, fullName: updated.fullName ?? "" });
      showAlert(t('account.saved'), 'success');
    }, (error) => error instanceof ApiError && error.message.toLowerCase().includes("username is already taken")
      ? t('auth.err_username_taken') : t('account.save_failed'));
  };

  const changePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.next !== passwords.confirm) return showAlert(t('account.password_mismatch'), 'error');
    if (!isStrongPassword(passwords.next)) return showAlert(t('account.password_weak'), 'error');
    run(async () => {
      await accountApi.changePassword(token, passwords.current, passwords.next);
      setPasswords({ current: "", next: "", confirm: "" });
      showAlert(t('account.password_changed'), 'success');
    }, (error) => error instanceof ApiError && error.message.includes("incorrect") ? t('account.wrong_password') : t('account.save_failed'));
  };

  const deleteAccount = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await accountApi.deleteAccount(token, deletePassword);
      logout();
      navigate("/");
    }, (error) => error instanceof ApiError && error.message.includes("incorrect") ? t('account.wrong_password') : t('account.delete_failed'));
  };

  const profileUnchanged = profile.fullName === (account.fullName ?? "") && profile.username === account.username
    && profile.birthDate === (account.birthDate ?? "");

  return (
    <section className="settings-group">
      <h2 className="settings-group-title">{t('account.title')}</h2>
      <div className="account-settings card">

      <form className="account-form" onSubmit={saveProfile}>
        <label>
          <span>{t('account.email_label')}</span>
          <input className="input" type="email" value={account.email} disabled />
        </label>
        <label>
          <span>{t('account.full_name')}</span>
          <input className="input" type="text" value={profile.fullName} maxLength={100} required
                 onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
        </label>
        <label>
          <span>{t('account.username')}</span>
          <input className="input" type="text" value={profile.username} minLength={3} maxLength={20} required
                 onChange={(e) => setProfile({ ...profile, username: e.target.value })} />
        </label>
        <label>
          <span>{t('account.birth_date')}</span>
          <input className="input" type="date" value={profile.birthDate} max={new Date().toISOString().slice(0, 10)}
                 onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })} />
        </label>
        <button type="submit" className="btn btn-primary account-button" disabled={busy || profileUnchanged}>{t('account.save')}</button>
      </form>

      <hr />

      {account.demo ? (
        // sdílený účet veřejné ukázky: heslo ani smazání účtu nejsou k dispozici
        <p className="account-demo-note">{t('account.demo_note')}</p>
      ) : (
      <form className="account-form" onSubmit={changePassword}>
        <h3>{t('account.password_title')}</h3>
        <label>
          <span>{t('account.current_password')}</span>
          <input className="input" type="password" autoComplete="current-password" value={passwords.current} required
                 onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
        </label>
        <div className="account-field">
          <label>
            <span>{t('account.new_password')}</span>
            <input className="input" type="password" autoComplete="new-password" value={passwords.next} required aria-describedby="new-password-hint"
                   onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
          </label>
          {/* nápověda mimo label, aby nebyla součástí názvu pole pro čtečky obrazovky */}
          <small id="new-password-hint">{t('account.password_weak')}</small>
        </div>
        <label>
          <span>{t('account.confirm_password')}</span>
          <input className="input" type="password" autoComplete="new-password" value={passwords.confirm} required
                 onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
        </label>
        <button type="submit" className="btn btn-primary account-button" disabled={busy}>{t('account.change_password')}</button>
      </form>
      )}

      {account.role !== 'ROLE_ADMIN' && !account.demo && (
        <>
          <hr />
          <form className="account-form danger-zone" onSubmit={deleteAccount}>
            <h3>{t('account.delete_title')}</h3>
            <p>{t('account.delete_warning')}</p>
            <label>
              <span>{t('account.delete_password_label')}</span>
              <input className="input" type="password" autoComplete="current-password" value={deletePassword} required
                     onChange={(e) => setDeletePassword(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-danger-solid account-button" disabled={busy || deletePassword === ""}>
              {t('account.delete_button')}
            </button>
          </form>
        </>
      )}
      </div>
    </section>
  );
};

export default AccountSettings;
