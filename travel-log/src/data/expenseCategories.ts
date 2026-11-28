// Kategorie výdajů na cestě (kódy stejné jako ExpenseCategory na backendu, texty v locales pod budget.category_<KÓD>).
import { BedDouble, Bus, Coins, ShoppingBag, Ticket, Utensils, type LucideIcon } from 'lucide-react';

export const EXPENSE_CATEGORIES = ['TRANSPORT', 'ACCOMMODATION', 'FOOD', 'ACTIVITIES', 'SHOPPING', 'OTHER'] as const;
export type ExpenseCategory = typeof EXPENSE_CATEGORIES[number];

export const expenseIcons: Record<ExpenseCategory, LucideIcon> = {
  TRANSPORT: Bus,
  ACCOMMODATION: BedDouble,
  FOOD: Utensils,
  ACTIVITIES: Ticket,
  SHOPPING: ShoppingBag,
  OTHER: Coins,
};
