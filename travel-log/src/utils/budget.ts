// Souhrn výdajů cesty v jedné měně: celkem, podle kategorií a vůči plánovanému rozpočtu.
import type { TripExpense } from '../context/TripContext';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../data/expenseCategories';
import { convert, type Rates } from '../services/exchangeApi';

export interface BudgetSummary {
  total: number;                                          // součet přepočtených výdajů v cílové měně
  byCategory: { category: ExpenseCategory; amount: number }[]; // jen kategorie s výdaji, od největší
  missingRates: string[];                                  // měny, pro které chybí kurz (nejsou v součtu)
}

export const summarize = (expenses: TripExpense[], currency: string, rates: Rates | null): BudgetSummary => {
  const sums = new Map<ExpenseCategory, number>();
  const missing = new Set<string>();
  for (const expense of expenses) {
    const value = convert(expense.amount, expense.currency, currency, rates);
    if (value === null) {
      missing.add(expense.currency);
      continue;
    }
    sums.set(expense.category, (sums.get(expense.category) ?? 0) + value);
  }
  const byCategory = EXPENSE_CATEGORIES
    .filter((category) => sums.has(category))
    .map((category) => ({ category, amount: sums.get(category)! }))
    .sort((a, b) => b.amount - a.amount);
  return { total: byCategory.reduce((sum, c) => sum + c.amount, 0), byCategory, missingRates: [...missing] };
};

export type BudgetState = 'none' | 'ok' | 'near' | 'over';

// stav vůči rozpočtu: do 85 % v pořádku, do 100 % blízko limitu, nad limitem překročeno
export const budgetState = (spent: number, budget: number | null): BudgetState => {
  if (!budget) return 'none';
  const ratio = spent / budget;
  return ratio > 1 ? 'over' : ratio >= 0.85 ? 'near' : 'ok';
};

// částka v dané měně podle jazyka (bez desetin u velkých částek)
export const formatMoney = (amount: number, currency: string, lang: string): string => {
  try {
    return new Intl.NumberFormat(lang, { style: 'currency', currency, maximumFractionDigits: amount >= 1000 ? 0 : 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
};
