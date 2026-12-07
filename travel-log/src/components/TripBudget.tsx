import React, { useEffect, useMemo, useState } from "react";
import { Check, PiggyBank, Plus, TriangleAlert, Wallet, X } from "lucide-react";
import { useTrips, type Trip } from "../context/TripContext";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { EXPENSE_CATEGORIES, expenseIcons, type ExpenseCategory } from "../data/expenseCategories";
import { baseTranslations } from "../data/translations";
import { loadRates, convert, type Rates } from "../services/exchangeApi";
import { loadCountries } from "../services/countriesApi";
import { budgetState, formatMoney, summarize } from "../utils/budget";
import { tripDays } from "../utils/format";
import ConfirmPopover from "./ConfirmPopover";
import "../styles/componentsStyles/TripBudget.scss";

const CURRENCIES = Object.keys(baseTranslations.currencies).sort();
const NOTE_MAX_LENGTH = 120;

// měna domovské země (podle nastavení), ve které uživatel výdaje obvykle počítá
const useHomeCurrency = (): string | null => {
  const { token } = useAuth();
  const { settings } = useSettings();
  const [currency, setCurrency] = useState<string | null>(null);
  useEffect(() => {
    if (!settings.homeCountry) return;
    let ignore = false;
    loadCountries(token)
      .then((countries) => { if (!ignore) setCurrency(countries.find((c) => c.isoCode === settings.homeCountry)?.currencyCode ?? null); })
      .catch(() => { /* bez číselníku se použije měna cesty */ });
    return () => { ignore = true; };
  }, [token, settings.homeCountry]);
  return settings.homeCountry ? currency : null;
};

const CurrencySelect: React.FC<{ value: string; onChange: (code: string) => void; label: string }> = ({ value, onChange, label }) => (
  <select className="input budget-currency" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
    {CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}
  </select>
);

// rozpočet cesty: celková útrata, ukazatel vůči plánu, útraty podle kategorií a seznam výdajů
const TripBudget: React.FC<{ trip: Trip }> = ({ trip }) => {
  const { t, plural, lang } = useLanguage();
  const { setBudget, addExpense, deleteExpense } = useTrips();
  const { showAchievement } = useAchievementToast();
  const homeCurrency = useHomeCurrency();
  const expenses = useMemo(() => trip.expenses ?? [], [trip.expenses]);

  // výdaje se sčítají v měně rozpočtu, jinak v měně domova, jinak v měně státu cesty
  const currency = trip.budgetCurrency ?? homeCurrency ?? trip.country.currencyCode ?? 'EUR';
  const [rates, setRates] = useState<Rates | null>(null);
  const [ratesFailed, setRatesFailed] = useState(false);
  const needsRates = expenses.some((e) => e.currency !== currency);

  useEffect(() => {
    if (!needsRates) return;
    let ignore = false;
    loadRates(currency)
      .then((data) => { if (!ignore) { setRates(data); setRatesFailed(false); } })
      .catch(() => { if (!ignore) setRatesFailed(true); });
    return () => { ignore = true; };
  }, [currency, needsRates]);

  const summary = useMemo(() => summarize(expenses, currency, rates), [expenses, currency, rates]);
  const budget = trip.budgetAmount ?? null;
  const state = budgetState(summary.total, budget);
  const days = tripDays(trip.arrivalDate, trip.departureDate);
  const maxCategory = summary.byCategory[0]?.amount ?? 0;
  const money = (amount: number, code = currency) => formatMoney(amount, code, lang);

  // formulář výdaje: měna naposledy použitá, jinak měna státu cesty
  const lastCurrency = expenses[expenses.length - 1]?.currency;
  const [category, setCategory] = useState<ExpenseCategory>('FOOD');
  const [amount, setAmount] = useState("");
  const [expenseCurrency, setExpenseCurrency] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formCurrency = expenseCurrency ?? lastCurrency ?? trip.country.currencyCode ?? currency;

  // úprava rozpočtu
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [budgetCurrency, setBudgetCurrency] = useState(currency);

  const parse = (value: string) => Number(value.replace(',', '.').replace(/\s/g, ''));

  const submitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parse(amount);
    if (!(value > 0)) {
      setError(t('budget.err_amount'));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const unlocked = await addExpense(trip.id, { category, amount: Math.round(value * 100) / 100, currency: formCurrency, note });
      setAmount("");
      setNote("");
      unlocked.forEach((achievement) => showAchievement({
        code: achievement.code,
        title: t(`achievements.${achievement.code}.title`),
        svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
      }));
    } catch (err) {
      console.error("Expense save failed:", err);
      setError(t('budget.err_save'));
    } finally {
      setBusy(false);
    }
  };

  const saveBudget = async () => {
    const value = parse(budgetInput);
    setBusy(true);
    try {
      await setBudget(trip.id, value > 0 ? Math.round(value * 100) / 100 : null, value > 0 ? budgetCurrency : null);
      setEditingBudget(false);
    } catch (err) {
      console.error("Budget save failed:", err);
      setError(t('budget.err_save'));
    } finally {
      setBusy(false);
    }
  };

  const startBudgetEdit = () => {
    setBudgetInput(budget ? String(budget) : "");
    setBudgetCurrency(currency);
    setEditingBudget(true);
  };

  return (
    <section className="card trip-budget fade-in-up">
      <header className="budget-header">
        <div className="budget-heading">
          <span className="budget-icon"><Wallet size={18} /></span>
          <h2>{t('budget.title')}</h2>
        </div>
        {!editingBudget && (
          <button type="button" className="btn btn-sm btn-secondary" onClick={startBudgetEdit}>
            <PiggyBank size={16} /> {budget ? t('budget.edit_budget') : t('budget.set_budget')}
          </button>
        )}
      </header>

      {editingBudget && (
        <div className="budget-edit">
          <input className="input" inputMode="decimal" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)}
                 placeholder={t('budget.budget_placeholder')} aria-label={t('budget.planned')} autoFocus />
          <CurrencySelect value={budgetCurrency} onChange={setBudgetCurrency} label={t('budget.currency')} />
          <button type="button" className="btn btn-primary btn-sm" onClick={saveBudget} disabled={busy}><Check size={16} /> {t('budget.save')}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingBudget(false)}>{t('add_trip.cancel')}</button>
        </div>
      )}

      {/* hlavní číslo: kolik cesta stála, a průměr na den */}
      <div className="budget-hero">
        <div>
          <span className="budget-label">{t('budget.spent')}</span>
          <strong className="budget-total">{money(summary.total)}</strong>
          <span className="budget-sub">{t('budget.per_day', { amount: money(summary.total / days) })}</span>
        </div>
        {budget && (
          <div className={`budget-state state-${state}`}>
            {state === 'over' ? <TriangleAlert size={16} /> : <Check size={16} />}
            <span>{state === 'over'
              ? t('budget.over', { amount: money(summary.total - budget) })
              : t('budget.left', { amount: money(budget - summary.total) })}</span>
          </div>
        )}
      </div>

      {budget && (
        <div className="budget-meter">
          <div className="budget-meter-track" role="meter" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={Math.round(summary.total)}
               aria-label={t('budget.meter_label', { spent: money(summary.total), budget: money(budget) })}>
            <span className={`budget-meter-fill state-${state}`} style={{ width: `${Math.min(100, (summary.total / budget) * 100)}%` }} />
          </div>
          <span className="budget-meter-caption">{t('budget.of_budget', { percent: Math.round((summary.total / budget) * 100), budget: money(budget) })}</span>
        </div>
      )}

      {(summary.missingRates.length > 0 || (needsRates && ratesFailed)) && (
        <p className="budget-note">{t('budget.missing_rates', { currencies: summary.missingRates.join(', ') || '—' })}</p>
      )}

      {/* útraty podle kategorií: seřazené pruhy v jednom odstínu */}
      {summary.byCategory.length > 0 && (
        <ul className="budget-categories" aria-label={t('budget.by_category')}>
          {summary.byCategory.map(({ category: cat, amount: value }) => {
            const Icon = expenseIcons[cat];
            const share = Math.round((value / summary.total) * 100);
            return (
              <li key={cat} tabIndex={0} aria-label={`${t(`budget.category_${cat}`)}: ${money(value)} (${share} %)`}>
                <span className="budget-cat-name"><Icon size={15} /> {t(`budget.category_${cat}`)}</span>
                <span className="budget-cat-bar"><span style={{ width: `${(value / maxCategory) * 100}%` }} /></span>
                <span className="budget-cat-value">{money(value)}</span>
                <span className="budget-tooltip" role="tooltip">{share} %</span>
              </li>
            );
          })}
        </ul>
      )}

      {/* nový výdaj */}
      <form className="budget-form" onSubmit={submitExpense}>
        <div className="budget-category-picker" role="radiogroup" aria-label={t('budget.category')}>
          {EXPENSE_CATEGORIES.map((code) => {
            const Icon = expenseIcons[code];
            return (
              <button key={code} type="button" role="radio" aria-checked={category === code}
                      className={`choice-tile${category === code ? ' selected' : ''}`} onClick={() => setCategory(code)}>
                <span className="choice-icon"><Icon size={20} /></span>
                <span>{t(`budget.category_${code}`)}</span>
              </button>
            );
          })}
        </div>
        <div className="budget-form-row">
          <input className="input budget-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
                 placeholder={t('budget.amount_placeholder')} aria-label={t('budget.amount')} />
          <CurrencySelect value={formCurrency} onChange={setExpenseCurrency} label={t('budget.currency')} />
          <input className="input budget-note-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX_LENGTH}
                 placeholder={t('budget.note_placeholder')} aria-label={t('budget.note')} />
          <button type="submit" className="btn btn-primary" disabled={busy || !amount.trim()}><Plus size={16} /> {t('budget.add')}</button>
        </div>
        {error && <p className="budget-error" role="alert">{error}</p>}
      </form>

      {/* seznam výdajů od nejnovějšího */}
      {expenses.length > 0 ? (
        <ul className="budget-expenses">
          {[...expenses].reverse().map((expense) => {
            const Icon = expenseIcons[expense.category];
            const converted = expense.currency !== currency ? convert(expense.amount, expense.currency, currency, rates) : null;
            return (
              <li key={expense.id}>
                <span className="budget-expense-icon"><Icon size={16} /></span>
                <span className="budget-expense-text">
                  <strong>{expense.note || t(`budget.category_${expense.category}`)}</strong>
                  <small>{t(`budget.category_${expense.category}`)}</small>
                </span>
                <span className="budget-expense-amount">
                  <strong>{money(expense.amount, expense.currency)}</strong>
                  {converted !== null && <small>≈ {money(converted)}</small>}
                </span>
                <ConfirmPopover
                  message={t('budget.delete_confirm')} confirmLabel={t('common.delete')} cancelLabel={t('common.cancel')}
                  align="end" onConfirm={() => deleteExpense(trip.id, expense.id)}
                  renderTrigger={(toggle, open) => (
                    <button type="button" className="budget-expense-delete" onClick={toggle} aria-expanded={open}
                            aria-label={t('budget.delete_expense')}><X size={14} /></button>
                  )}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="empty-hint budget-empty">{t('budget.empty')}</p>
      )}
      {expenses.length > 0 && <p className="budget-count">{plural('budget.expenses_count', expenses.length)}</p>}
    </section>
  );
};

export default TripBudget;
