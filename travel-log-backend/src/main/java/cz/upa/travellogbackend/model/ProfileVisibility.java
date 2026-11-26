package cz.upa.travellogbackend.model;

/*
nastavení soukromí profilu uživatele
určuje, kdo kromě vlastníka vidí mapu, statistiky, úspěchy a cesty (včetně poznámek a fotek)
*/
public enum ProfileVisibility {
    PUBLIC,  // každý přihlášený uživatel
    FRIENDS, // jen přijatí přátelé
    PRIVATE; // nikdo kromě vlastníka

    // jediné místo, kde se rozhoduje o přístupu k cizímu profilu
    public boolean allows(boolean isOwner, boolean areFriends) {
        return isOwner || this == PUBLIC || (this == FRIENDS && areFriends);
    }
}
