package cz.upa.travellogbackend.model;

/*
nálada dne v deníku cesty (nepovinná); text a ikonu dohledá frontend podle kódu
stejné hodnoty hlídá CHECK constraint ck_entry_mood v tabulce trip_entries
*/
public enum EntryMood {
    AMAZING,
    HAPPY,
    NEUTRAL,
    TIRED,
    BAD
}
