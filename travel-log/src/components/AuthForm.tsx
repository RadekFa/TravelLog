import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Formik, Form, useField, useFormikContext } from 'formik';
import type { FormikHelpers } from 'formik';
import * as Yup from 'yup';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, AtSign, Check, Circle, CircleAlert, Compass, Eye, EyeOff, LoaderCircle, Lock, Mail,
  Map as MapIcon, NotebookPen, TriangleAlert, Trophy, User, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { API_URL, DEMO_ENABLED } from '../config/api';
import { authApi } from '../services/authApi';
import {
  PASSWORD_RULES, USERNAME_MAX, USERNAME_MIN, USERNAME_PATTERN, daysInMonth, isUsernameFormatValid,
  meetsPasswordRules, passwordStrength, suggestUsername, toIsoDate,
} from '../utils/authValidation';
import '../styles/componentsStyles/AuthForm.scss';

interface AuthValues {
  email: string;
  password: string;
  confirmPassword: string;
  name: string;
  username: string;
  birthDate: Date | null;
}

interface AuthFormProps {
  isLogin: boolean;
  toggleAuth: () => void;
}

// výsledek kontroly dostupnosti uživatelského jména (available null = kontrola se nepovedla)
interface UsernameCheck {
  value: string;
  available: boolean | null;
}

const INITIAL_VALUES: AuthValues = { email: '', password: '', confirmPassword: '', name: '', username: '', birthDate: null };

// pole backendu → pole formuláře (pro chyby validace vrácené serverem)
const SERVER_FIELDS: Record<string, keyof AuthValues> = {
  email: 'email', password: 'password', username: 'username', fullName: 'name', birthDate: 'birthDate',
};

// validační schémata s hláškami v aktuálním jazyce; registrace má zvlášť první krok (účet) a celý formulář
const createSchemas = (t: (key: string) => string) => {
  const required = t('auth.v_required');
  const email = Yup.string().trim().email(t('auth.v_email')).required(required);
  const accountStep = {
    email,
    password: Yup.string()
      .test('rules', t('auth.v_password_rules'), (value) => meetsPasswordRules(value ?? ''))
      .required(required),
    confirmPassword: Yup.string().oneOf([Yup.ref('password')], t('auth.v_passwords_match')).required(required),
  };
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  return {
    login: Yup.object({ email, password: Yup.string().required(required) }),
    signupAccount: Yup.object(accountStep),
    signup: Yup.object({
      ...accountStep,
      name: Yup.string().trim().min(2, t('auth.v_too_short')).max(100, t('auth.v_too_long')).required(required),
      username: Yup.string().trim()
        .min(USERNAME_MIN, t('auth.v_too_short'))
        .max(USERNAME_MAX, t('auth.v_too_long'))
        .matches(USERNAME_PATTERN, t('auth.v_username_format'))
        .required(required),
      birthDate: Yup.date().nullable().max(endOfToday, t('auth.v_birth_future')).required(t('auth.v_birth_date')),
    }),
  };
};

type InputFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name'> & {
  name: Exclude<keyof AuthValues, 'birthDate'>;
  label: string;
  icon: LucideIcon;
  trailing?: React.ReactNode;
  showError?: boolean;
  children?: React.ReactNode;
};

// textové pole s ikonou, popiskem napojeným přes id a chybou pod polem
const InputField: React.FC<InputFieldProps> = ({ name, label, icon: Icon, trailing, showError = true, children, ...input }) => {
  const [field, meta] = useField<string>(name);
  const id = `auth-${name}`;
  const invalid = Boolean(meta.touched && meta.error);
  return (
    <div className="input-group">
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap${trailing ? ' has-trailing' : ''}`}>
        <Icon className="input-icon" size={18} aria-hidden />
        <input
          id={id}
          {...field}
          {...input}
          className={invalid ? 'input-error' : undefined}
          aria-invalid={invalid}
          aria-describedby={invalid && showError ? `${id}-error` : input['aria-describedby']}
        />
        {trailing}
      </div>
      {showError && invalid && <span id={`${id}-error`} className="error-text">{meta.error}</span>}
      {children}
    </div>
  );
};

// heslo s tlačítkem pro zobrazení a upozorněním na zapnutý Caps Lock
const PasswordField: React.FC<Omit<InputFieldProps, 'icon' | 'type' | 'trailing'>> = ({ children, ...props }) => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const detectCapsLock = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'));

  return (
    <InputField
      {...props}
      icon={Lock}
      type={visible ? 'text' : 'password'}
      placeholder="••••••••"
      spellCheck={false}
      onKeyDown={detectCapsLock}
      onKeyUp={detectCapsLock}
      trailing={(
        <button type="button" className="input-action" onClick={() => setVisible((v) => !v)}
                aria-label={t(visible ? 'auth.hide_password' : 'auth.show_password')} aria-pressed={visible}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      )}
    >
      {capsLock && <span className="field-note caps-warning"><TriangleAlert size={14} aria-hidden /> {t('auth.caps_lock')}</span>}
      {children}
    </InputField>
  );
};

// průběžná kontrola pravidel hesla a jeho síly (pravidla odpovídají backendu)
const PasswordFeedback: React.FC = () => {
  const { t } = useLanguage();
  const { values, touched } = useFormikContext<AuthValues>();
  const strength = passwordStrength(values.password);

  return (
    <div className="pw-feedback" id="auth-password-rules">
      <div className="pw-strength">
        <span className={`pw-meter level-${strength}`} aria-hidden><span /><span /><span /><span /></span>
        <span className="pw-strength-label">
          {strength > 0 ? <>{t('auth.pw_strength')}: <strong>{t(`auth.pw_level_${strength}`)}</strong></> : t('auth.pw_requirements')}
        </span>
      </div>
      <ul className="pw-rules">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(values.password);
          return (
            <li key={rule.key} className={met ? 'met' : touched.password ? 'missing' : undefined}>
              {met ? <Check size={14} strokeWidth={3} aria-hidden /> : <Circle size={14} aria-hidden />}
              {t(`auth.pw_rule_${rule.key}`)}
              <span className="sr-only"> – {t(met ? 'auth.rule_met' : 'auth.rule_missing')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// potvrzení hesla se zprávou, že se hesla shodují
const ConfirmPasswordField: React.FC = () => {
  const { t } = useLanguage();
  const { values } = useFormikContext<AuthValues>();
  const matches = values.confirmPassword !== '' && values.confirmPassword === values.password;
  return (
    <PasswordField name="confirmPassword" label={t('auth.confirm_password')} autoComplete="new-password">
      {matches && <span className="field-note field-ok"><Check size={14} strokeWidth={3} aria-hidden /> {t('auth.passwords_match')}</span>}
    </PasswordField>
  );
};

// celé jméno; dokud uživatel jméno nepřepsal, navrhuje z něj uživatelské jméno
const NameField: React.FC<{ usernameEditedRef: React.RefObject<boolean> }> = ({ usernameEditedRef }) => {
  const { t } = useLanguage();
  const { setFieldValue } = useFormikContext<AuthValues>();
  return (
    <InputField
      name="name"
      label={t('auth.full_name')}
      icon={User}
      placeholder={t('auth.name_placeholder')}
      autoComplete="name"
      autoCapitalize="words"
      onChange={(e) => {
        setFieldValue('name', e.target.value);
        if (!usernameEditedRef.current) setFieldValue('username', suggestUsername(e.target.value));
      }}
    />
  );
};

interface UsernameFieldProps {
  check: UsernameCheck | null;
  onChecked: (check: UsernameCheck) => void;
  usernameEditedRef: React.RefObject<boolean>;
}

// uživatelské jméno s průběžnou kontrolou, zda je volné
const UsernameField: React.FC<UsernameFieldProps> = ({ check, onChecked, usernameEditedRef }) => {
  const { t } = useLanguage();
  const { values, errors, touched, setFieldValue } = useFormikContext<AuthValues>();
  const value = values.username.trim();
  const formatValid = isUsernameFormatValid(value);

  // dotaz se pošle až chvíli po dopsání; odpověď na starší hodnotu se zahodí
  useEffect(() => {
    if (!formatValid) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      authApi.usernameAvailable(value)
        .then((available) => { if (!cancelled) onChecked({ value, available }); })
        .catch(() => { if (!cancelled) onChecked({ value, available: null }); });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [value, formatValid, onChecked]);

  const status = !formatValid ? null
    : check?.value !== value ? 'checking'
    : check.available === null ? null
    : check.available ? 'free' : 'taken';
  const formikError = touched.username ? errors.username : undefined;
  const error = status === 'taken' ? t('auth.err_username_taken') : formikError;

  return (
    <InputField
      name="username"
      label={t('auth.username')}
      icon={AtSign}
      placeholder={t('auth.username_placeholder')}
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      maxLength={USERNAME_MAX}
      showError={false}
      aria-describedby="auth-username-note"
      onChange={(e) => {
        usernameEditedRef.current = e.target.value !== '';
        setFieldValue('username', e.target.value);
      }}
      trailing={status && (
        <span className={`input-status ${status}`} aria-hidden>
          {status === 'checking' ? <LoaderCircle size={18} /> : status === 'free' ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={3} />}
        </span>
      )}
    >
      <span id="auth-username-note" className={`field-note${error ? ' error-text' : status === 'free' ? ' field-ok' : ''}`} aria-live="polite">
        {error ?? (status === 'free' ? t('auth.username_free') : status === 'checking' ? t('auth.username_checking') : t('auth.username_hint'))}
      </span>
    </InputField>
  );
};

// datum narození ze tří výběrů; dny odpovídají zvolenému měsíci a roku
const BirthDateField: React.FC = () => {
  const { t, lang } = useLanguage();
  const [field, meta, helpers] = useField<Date | null>('birthDate');
  const [parts, setParts] = useState(() => {
    const date = field.value;
    return date instanceof Date
      ? { d: String(date.getDate()), m: String(date.getMonth()), y: String(date.getFullYear()) }
      : { d: '', m: '', y: '' };
  });

  const months = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(lang, { month: 'long' })),
    [lang],
  );
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 101 }, (_, i) => currentYear - i);
  // bez zvoleného roku se počítá s přestupným rokem, aby šel vybrat i 29. únor
  const dayCount = parts.m ? daysInMonth(parts.y ? Number(parts.y) : 2000, Number(parts.m)) : 31;

  const update = (key: 'd' | 'm' | 'y', value: string) => {
    const next = { ...parts, [key]: value };
    // po změně měsíce nebo roku se den zkrátí na poslední den měsíce (31. 4. → 30. 4.)
    if (next.d && next.m) {
      const max = daysInMonth(next.y ? Number(next.y) : 2000, Number(next.m));
      if (Number(next.d) > max) next.d = String(max);
    }
    setParts(next);
    helpers.setValue(next.d && next.m && next.y ? new Date(Number(next.y), Number(next.m), Number(next.d), 12) : null);
  };

  const invalid = Boolean(meta.touched && meta.error);
  return (
    <div className="input-group">
      <span className="input-label" id="auth-birthDate-label">{t('auth.birth_date')}</span>
      <div
        className="birthday-select-grid"
        role="group"
        aria-labelledby="auth-birthDate-label"
        aria-describedby={invalid ? 'auth-birthDate-error' : undefined}
        // pole se označí jako vyplňované až po opuštění celé skupiny výběrů
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) helpers.setTouched(true); }}
      >
        <select value={parts.d} aria-label={t('auth.day')} autoComplete="bday-day"
                className={`auth-select${invalid && !parts.d ? ' input-error' : ''}`} onChange={(e) => update('d', e.target.value)}>
          <option value="" disabled>{t('auth.day')}</option>
          {Array.from({ length: dayCount }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
        </select>
        <select value={parts.m} aria-label={t('auth.month')} autoComplete="bday-month"
                className={`auth-select${invalid && !parts.m ? ' input-error' : ''}`} onChange={(e) => update('m', e.target.value)}>
          <option value="" disabled>{t('auth.month')}</option>
          {months.map((m, i) => <option key={i} value={String(i)}>{m}</option>)}
        </select>
        <select value={parts.y} aria-label={t('auth.year')} autoComplete="bday-year"
                className={`auth-select${invalid && !parts.y ? ' input-error' : ''}`} onChange={(e) => update('y', e.target.value)}>
          <option value="" disabled>{t('auth.year')}</option>
          {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
        </select>
      </div>
      {invalid && <span id="auth-birthDate-error" className="error-text">{meta.error}</span>}
    </div>
  );
};

// ukazatel kroků registrace; na první krok se dá vrátit kliknutím
const SignupSteps: React.FC<{ step: number; onBack: () => void }> = ({ step, onBack }) => {
  const { t } = useLanguage();
  const items = [t('auth.step_account'), t('auth.step_profile')];
  return (
    <ol className="auth-steps">
      {items.map((label, i) => {
        const number = i + 1;
        const state = number < step ? 'done' : number === step ? 'current' : 'next';
        const content = (
          <>
            <span className="auth-step-dot">{state === 'done' ? <Check size={14} strokeWidth={3} aria-hidden /> : number}</span>
            <span>{label}</span>
          </>
        );
        return (
          <li key={label} className={state} aria-current={state === 'current' ? 'step' : undefined}>
            {state === 'done' ? <button type="button" onClick={onBack}>{content}</button> : <span className="auth-step-inner">{content}</span>}
          </li>
        );
      })}
    </ol>
  );
};

// pravý panel s fotkou a tím, co aplikace nabízí
const AuthPanel: React.FC = () => {
  const { t } = useLanguage();
  const points: { icon: LucideIcon; text: string }[] = [
    { icon: MapIcon, text: t('auth.panel_point1') },
    { icon: NotebookPen, text: t('auth.panel_point2') },
    { icon: Trophy, text: t('auth.panel_point3') },
  ];
  return (
    <div className="auth-right">
      <div className="auth-panel">
        <h3>{t('auth.panel_title')}</h3>
        <ul>
          {points.map(({ icon: Icon, text }, i) => (
            <li key={i} style={{ animationDelay: `${0.15 + i * 0.1}s` }}><span><Icon size={18} aria-hidden /></span>{text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const AuthForm: React.FC<AuthFormProps> = ({ isLogin, toggleAuth }) => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t, lang } = useLanguage();
  const schemas = useMemo(() => createSchemas(t), [t]);
  const [step, setStep] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheck | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [prevIsLogin, setPrevIsLogin] = useState(isLogin);
  // uživatelské jméno přepsané ručně se už podle celého jména nemění
  const usernameEditedRef = useRef(false);

  // při přepnutí mezi přihlášením a registrací začne formulář znovu od prvního kroku
  if (isLogin !== prevIsLogin) {
    setPrevIsLogin(isLogin);
    setStep(1);
    setFormError(null);
  }

  const validationSchema = isLogin ? schemas.login : step === 1 ? schemas.signupAccount : schemas.signup;

  // chyba registrace z backendu se ukáže u konkrétního pole, pokud to jde
  const showRegisterError = (status: number, data: unknown, values: AuthValues, helpers: FormikHelpers<AuthValues>) => {
    const message = (data as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message.toLowerCase().includes('email')) {
      setStep(1);
      helpers.setFieldError('email', t('auth.err_email_taken'));
      return;
    }
    if (typeof message === 'string' && message.toLowerCase().includes('username')) {
      setUsernameCheck({ value: values.username.trim(), available: false });
      return;
    }
    if (message && typeof message === 'object') {
      const errors: Partial<Record<keyof AuthValues, string>> = {};
      Object.entries(message as Record<string, unknown>).forEach(([key, value]) => {
        if (SERVER_FIELDS[key]) errors[SERVER_FIELDS[key]] = String(value);
      });
      if (Object.keys(errors).length > 0) {
        if (errors.email || errors.password) setStep(1);
        helpers.setErrors(errors);
        setFormError(t('auth.err_validation'));
        return;
      }
    }
    setFormError(t('auth.err_register_failed', { status }));
  };

  // veřejná ukázka: přihlášení jako demo uživatel bez hesla (na bezplatném hostingu se server může chvíli probouzet)
  const tryDemo = async () => {
    setFormError(null);
    setDemoBusy(true);
    try {
      const data = await authApi.demoLogin(lang);
      await login({ ...data, fullName: data.fullName ?? '' });
      navigate('/map');
    } catch {
      setFormError(t('auth.demo_failed'));
      setDemoBusy(false);
    }
  };

  const handleSubmit = async (values: AuthValues, helpers: FormikHelpers<AuthValues>) => {
    setFormError(null);

    // první krok registrace je platný → pokračuje se na profil (pole profilu zatím nejsou „dotčená“)
    if (!isLogin && step === 1) {
      helpers.setTouched({ email: true, password: true, confirmPassword: true }, false);
      setStep(2);
      return;
    }
    const username = values.username.trim();
    if (!isLogin && usernameCheck?.value === username && usernameCheck.available === false) return;

    const email = values.email.trim().toLowerCase();
    const payload = isLogin
      ? { email, password: values.password }
      : {
          email,
          password: values.password,
          username,
          fullName: values.name.trim(),
          birthDate: values.birthDate ? toIsoDate(values.birthDate) : null,
          language: lang, // nový účet převezme jazyk zvolený na úvodní stránce
        };

    try {
      const response = await fetch(`${API_URL}${isLogin ? '/api/users/login' : '/api/users/register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const text = await response.text();
      let data: Record<string, unknown> | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // odpověď nebyla JSON (např. text chyby přihlášení)
      }

      if (response.ok && data?.token) {
        await login({
          token: String(data.token),
          username: String(data.username),
          role: String(data.role),
          registrationYear: Number(data.registrationYear),
          fullName: String(data.fullName ?? (isLogin ? '' : values.name.trim())),
          id: Number(data.id) || 0,
          email: String(data.email ?? email),
        });
        navigate('/map');
        return;
      }

      if (isLogin) {
        // zablokovaný účet dostane vlastní hlášku (backend ji vrací až po ověření hesla)
        if (response.status === 403 && text.toLowerCase().includes('blocked')) setFormError(t('auth.err_blocked'));
        else if (response.status === 401 || response.status === 403) setFormError(t('auth.err_invalid_credentials'));
        else setFormError(t('auth.err_failed', { status: response.status }));
        return;
      }
      showRegisterError(response.status, data, values, helpers);
    } catch (error) {
      // sem se dojde jen tehdy, když server vůbec neodpovídá
      console.error(error);
      setFormError(t('auth.err_server'));
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-left">
        <div className="auth-header">
          <h2>{isLogin ? t('auth.welcome_back') : t('auth.create_account')}</h2>
          <p>{isLogin ? t('auth.login_subtitle') : t('auth.signup_subtitle')}</p>
        </div>
        <div className="auth-toggle">
          <button type="button" className={isLogin ? 'active' : ''} aria-pressed={isLogin} onClick={() => !isLogin && toggleAuth()}>{t('auth.log_in')}</button>
          <button type="button" className={!isLogin ? 'active' : ''} aria-pressed={!isLogin} onClick={() => isLogin && toggleAuth()}>{t('auth.sign_up')}</button>
        </div>

        <Formik<AuthValues>
          key={isLogin ? 'login' : 'signup'}
          initialValues={INITIAL_VALUES}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
        >
          {({ isSubmitting }) => (
            <Form className="auth-form" noValidate>
              {!isLogin && <SignupSteps step={step} onBack={() => setStep(1)} />}

              <AnimatePresence mode="wait" initial={false}>
                {(isLogin || step === 1) && (
                  <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }} className="form-body">
                    <InputField
                      name="email"
                      label={t('auth.email')}
                      icon={Mail}
                      type="email"
                      inputMode="email"
                      placeholder="email@example.com"
                      autoComplete={isLogin ? 'username' : 'email'}
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                    {isLogin ? (
                      <PasswordField name="password" label={t('auth.password')} autoComplete="current-password" />
                    ) : (
                      <>
                        <PasswordField name="password" label={t('auth.password')} autoComplete="new-password"
                                       showError={false} aria-describedby="auth-password-rules">
                          <PasswordFeedback />
                        </PasswordField>
                        <ConfirmPasswordField />
                      </>
                    )}
                  </motion.div>
                )}

                {!isLogin && step === 2 && (
                  <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }} className="form-body">
                    <NameField usernameEditedRef={usernameEditedRef} />
                    <UsernameField check={usernameCheck} onChecked={setUsernameCheck} usernameEditedRef={usernameEditedRef} />
                    <BirthDateField />
                  </motion.div>
                )}
              </AnimatePresence>

              {formError && (
                <div className="form-alert" role="alert"><CircleAlert size={18} aria-hidden /> <span>{formError}</span></div>
              )}

              {isLogin ? (
                <button type="submit" disabled={isSubmitting} className="submit-btn">
                  {isSubmitting && <LoaderCircle className="spin" size={18} aria-hidden />}
                  {isSubmitting ? t('auth.logging_in') : t('auth.log_in')}
                </button>
              ) : step === 1 ? (
                <button type="submit" className="submit-btn">
                  {t('auth.continue')} <ArrowRight size={18} aria-hidden />
                </button>
              ) : (
                <div className="btn-row">
                  <button type="button" className="secondary-btn" onClick={() => setStep(1)}>
                    <ArrowLeft size={18} aria-hidden /> {t('common.back')}
                  </button>
                  <button type="submit" disabled={isSubmitting} className="submit-btn">
                    {isSubmitting && <LoaderCircle className="spin" size={18} aria-hidden />}
                    {isSubmitting ? t('auth.creating') : t('auth.create_account_btn')}
                  </button>
                </div>
              )}

              {isLogin && DEMO_ENABLED && (
                <div className="auth-demo">
                  <span className="auth-demo-divider">{t('auth.demo_or')}</span>
                  <button type="button" className="secondary-btn" onClick={() => void tryDemo()} disabled={demoBusy || isSubmitting}>
                    {demoBusy ? <LoaderCircle className="spin" size={18} aria-hidden /> : <Compass size={18} aria-hidden />}
                    {demoBusy ? t('auth.demo_loading') : t('auth.demo_try')}
                  </button>
                  <small>{t('auth.demo_hint')}</small>
                </div>
              )}

              <div className="footer-text">
                <p>
                  {isLogin ? t('auth.no_account') : t('auth.have_account')}{' '}
                  <button type="button" onClick={toggleAuth}>{isLogin ? t('auth.sign_up') : t('auth.log_in')}</button>
                </p>
              </div>
            </Form>
          )}
        </Formik>
      </div>
      <AuthPanel />
    </div>
  );
};

export default AuthForm;
