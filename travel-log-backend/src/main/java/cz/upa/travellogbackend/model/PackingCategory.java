package cz.upa.travellogbackend.model;

/*
skupina položky balicího seznamu; text dohledá frontend podle kódu
stejné hodnoty hlídá CHECK constraint ck_packing_category v tabulce trip_packing_items
*/
public enum PackingCategory {
    DOCUMENTS,
    CLOTHES,
    TOILETRIES,
    ELECTRONICS,
    HEALTH,
    OTHER
}
