package cz.upa.travellogbackend.model;

/*
kategorie výdaje na cestě; text a ikonu dohledá frontend podle kódu
stejné hodnoty hlídá CHECK constraint ck_expense_category v tabulce trip_expenses
*/
public enum ExpenseCategory {
    TRANSPORT,
    ACCOMMODATION,
    FOOD,
    ACTIVITIES,
    SHOPPING,
    OTHER
}
