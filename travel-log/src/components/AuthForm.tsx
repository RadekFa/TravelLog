import React, { useMemo, useState } from 'react';
import { Formik, Field, Form, ErrorMessage } from 'formik';
import type { FieldProps, FormikHelpers } from 'formik';
import * as Yup from 'yup';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { API_URL } from '../config/api';
// IMPORT NOVÉHO KONTEXTU
import { useAlertToast } from '../context/AlertToastContext';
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

const BirthdaySelects = ({ form, field }: FieldProps) => {
  const { t, lang } = useLanguage();
  // názvy měsíců v aktuálním jazyce; hodnotou výběru je číslo měsíce (0–11)
  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(lang, { month: 'long' }));
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => currentYear - i);

  const [partialDate, setPartialDate] = useState(() => {
    if (field.value instanceof Date) {
      return {
        d: field.value.getDate().toString(),
        m: field.value.getMonth().toString(),
        y: field.value.getFullYear().toString()
      };
    }
    return { d: '', m: '', y: '' };
  });

  const handleSelectChange = (type: 'd' | 'm' | 'y', value: string) => {
    const newPartial = { ...partialDate, [type]: value };
    setPartialDate(newPartial);

    if (newPartial.d && newPartial.m && newPartial.y) {
      const monthIndex = parseInt(newPartial.m);
      const newDate = new Date(parseInt(newPartial.y), monthIndex, parseInt(newPartial.d), 12, 0, 0);

      if (newDate.getMonth() === monthIndex) {
        form.setFieldValue(field.name, newDate);
        return;
      }
    }
    form.setFieldValue(field.name, null);
  };

  return (
    <div className="birthday-select-grid">
      <select value={partialDate.d} className="auth-select" onChange={(e) => handleSelectChange('d', e.target.value)}>
        <option value="" disabled>{t('auth.day')}</option>
        {days.map(d => <option key={d} value={d.toString()}>{d}</option>)}
      </select>

      <select value={partialDate.m} className="auth-select" onChange={(e) => handleSelectChange('m', e.target.value)}>
        <option value="" disabled>{t('auth.month')}</option>
        {months.map((m, i) => <option key={i} value={i.toString()}>{m}</option>)}
      </select>

      <select value={partialDate.y} className="auth-select" onChange={(e) => handleSelectChange('y', e.target.value)}>
        <option value="" disabled>{t('auth.year')}</option>
        {years.map(y => <option key={y} value={y.toString()}>{y}</option>)}
      </select>
    </div>
  );
};

// validační schémata s hláškami v aktuálním jazyce
const createSchemas = (t: (key: string) => string) => {
  const required = t('auth.v_required');
  const email = Yup.string().email(t('auth.v_email')).required(required);

  return {
    login: Yup.object().shape({
      email,
      password: Yup.string().required(required),
    }),
    signup: Yup.object().shape({
      email,
      password: Yup.string()
        .min(8, t('auth.v_min_length'))
        .matches(/[A-Z]/, t('auth.v_uppercase'))
        .matches(/[0-9]/, t('auth.v_number'))
        .required(required),
      confirmPassword: Yup.string().oneOf([Yup.ref('password')], t('auth.v_passwords_match')).required(required),
      name: Yup.string().min(2, t('auth.v_too_short')).required(required),
      username: Yup.string().min(3, t('auth.v_too_short')).required(required),
      birthDate: Yup.date().nullable().required(t('auth.v_birth_date')),
    }),
  };
};

const AuthForm: React.FC<AuthFormProps> = ({ isLogin, toggleAuth }) => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showAlert } = useAlertToast(); // Použití nového kontextu
  const { t, lang } = useLanguage();
  const schemas = useMemo(() => createSchemas(t), [t]);
  const [step, setStep] = useState(1);
  const [prevIsLogin, setPrevIsLogin] = useState(isLogin);

  // při přepnutí mezi přihlášením a registrací začne formulář od prvního kroku
  if (isLogin !== prevIsLogin) {
    setPrevIsLogin(isLogin);
    setStep(1);
  }

  const handleSubmit = async (values: AuthValues, helpers: FormikHelpers<AuthValues>) => {
    try {
      const payload = {
        email: values.email,
        password: values.password,
        username: values.username,
        fullName: values.name,
        birthDate: values.birthDate ? values.birthDate.toISOString().split('T')[0] : null,
        language: lang // nový účet převezme jazyk zvolený na úvodní stránce
      };

      const endpoint = isLogin ? '/api/users/login' : '/api/users/register';
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });

      // 1. Nejprve zkusíme z backendu vyždímat tělo (ideálně tam bude smysluplný text/JSON)
      let data = null;
      let responseText = "";
      try {
        responseText = await response.text();
        if (responseText) {
            data = JSON.parse(responseText);
        }
      } catch {
        // Ignorujeme, prostě to nebyl JSON
      }

      if (response.ok) {
        helpers.setSubmitting(false);

        await login({
          token: data.token,
          username: data.username,
          role: data.role,
          registrationYear: data.registrationYear,
          fullName: data.fullName,
          id: data.id || 0,
          email: data.email || values.email
        });

        navigate('/map');
      } else {
        helpers.setSubmitting(false);

        // 2. Obsluha HTTP chyb podle statusu
        // zablokovaný účet dostane vlastní hlášku (backend ji vrací až po ověření hesla)
        if (response.status === 403 && responseText.toLowerCase().includes("blocked")) {
            showAlert(t('auth.err_blocked'), 'error');
            return;
        }
        if (response.status === 401 || response.status === 403) {
            showAlert(t('auth.err_invalid_credentials'), 'error');
            return;
        }

        // 3. Obsluha chyb z případného JSON těla (tvůj původní kód)
        if (data && typeof data === 'object') {
            if (data.message && data.message.toLowerCase().includes("email")) {
                showAlert(t('auth.err_email_taken'), 'error');
            } else if (data.message && data.message.toLowerCase().includes("username")) {
                showAlert(t('auth.err_username_taken'), 'error');
            } else if (data.email) {
                showAlert(data.email, 'error');
            } else {
                helpers.setErrors(data);
            }
        } else {
            // Pokud tu nemáme JSON, ale máme text, ukážeme ten (jinak fallback)
            showAlert(responseText || t('auth.err_failed', { status: response.status }), 'error');
        }
      }
    } catch (error) {
      // Sem to spadne JEDINĚ TEHDY, pokud backend vůbec neběží (např. spadne server)
      console.error(error);
      showAlert(t('auth.err_server'), 'error');
      helpers.setSubmitting(false);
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
          <button type="button" className={isLogin ? 'active' : ''} onClick={() => !isLogin && toggleAuth()}>{t('auth.log_in')}</button>
          <button type="button" className={!isLogin ? 'active' : ''} onClick={() => isLogin && toggleAuth()}>{t('auth.sign_up')}</button>
        </div>

        <Formik<AuthValues>
          initialValues={{ email: '', password: '', confirmPassword: '', name: '', username: '', birthDate: null }}
          validationSchema={isLogin ? schemas.login : schemas.signup}
          onSubmit={handleSubmit}
        >
          {({ isSubmitting, setFieldTouched, errors, values, touched }) => (
            <Form className="auth-form">
              <AnimatePresence mode="wait">
                {(isLogin || step === 1) && (
                  <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }} className="form-body">
                    <div className="input-group">
                      <label>{t('auth.email')}</label>
                      <Field name="email" type="email" placeholder="email@example.com" className={errors.email && touched.email ? 'input-error' : ''} />
                      <ErrorMessage name="email" component="span" className="error-text" />
                    </div>
                    <div className="input-group">
                      <label>{t('auth.password')}</label>
                      <Field name="password" type="password" placeholder="••••••••" className={errors.password && touched.password ? 'input-error' : ''} />
                      <ErrorMessage name="password" component="span" className="error-text" />
                    </div>
                    {!isLogin && (
                      <div className="input-group">
                        <label>{t('auth.confirm_password')}</label>
                        <Field name="confirmPassword" type="password" placeholder="••••••••" className={errors.confirmPassword && touched.confirmPassword ? 'input-error' : ''} />
                        <ErrorMessage name="confirmPassword" component="span" className="error-text" />
                      </div>
                    )}
                    {isLogin ? (
                      <button type="submit" disabled={isSubmitting} className="submit-btn">
                        {isSubmitting ? t('auth.logging_in') : t('auth.log_in')}
                      </button>
                    ) : (
                      <button type="button" className="submit-btn" onClick={async () => {
                        setFieldTouched('email', true); setFieldTouched('password', true); setFieldTouched('confirmPassword', true);
                        if (!errors.email && !errors.password && !errors.confirmPassword && values.email && values.password && values.confirmPassword) {
                          setStep(2);
                        }
                      }}>{t('auth.continue')}</button>
                    )}
                  </motion.div>
                )}

                {!isLogin && step === 2 && (
                  <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }} className="form-body">
                    <div className="input-group">
                      <label>{t('auth.full_name')}</label>
                      <Field name="name" placeholder="John Doe" className={errors.name && touched.name ? 'input-error' : ''} />
                      <ErrorMessage name="name" component="span" className="error-text" />
                    </div>
                    <div className="input-group">
                      <label>{t('auth.username')}</label>
                      <Field name="username" placeholder="john_explorer" className={errors.username && touched.username ? 'input-error' : ''} />
                      <ErrorMessage name="username" component="span" className="error-text" />
                    </div>
                    <div className="input-group">
                      <label>{t('auth.birth_date')}</label>
                      <Field name="birthDate" component={BirthdaySelects} />
                      <ErrorMessage name="birthDate" component="span" className="error-text" />
                    </div>
                    <div className="btn-row" style={{ display: 'flex', gap: '10px' }}>
                      <button type="button" className="submit-btn" style={{ background: '#f1f5f9', color: '#64748b' }} onClick={() => setStep(1)}>{t('auth.back')}</button>
                      <button type="submit" disabled={isSubmitting} className="submit-btn">
                        {isSubmitting ? t('auth.creating') : t('auth.create_account_btn')}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="footer-text">
                {isLogin ? (
                  <p>{t('auth.no_account')} <button type="button" onClick={toggleAuth}>{t('auth.sign_up')}</button></p>
                ) : (
                  <p>{t('auth.have_account')} <button type="button" onClick={toggleAuth}>{t('auth.log_in')}</button></p>
                )}
              </div>
            </Form>
          )}
        </Formik>
      </div>
      <div className="auth-right"></div>
    </div>
  );
};

export default AuthForm;