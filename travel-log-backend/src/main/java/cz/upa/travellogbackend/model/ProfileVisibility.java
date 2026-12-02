package cz.upa.travellogbackend.model;

/*
nastavení soukromí profilu uživatele (jako na Instagramu)
určuje, kdo kromě vlastníka vidí mapu, statistiky, úspěchy a cesty (včetně poznámek a fotek)
*/
public enum ProfileVisibility {
    PUBLIC,    // veřejný účet: každý přihlášený uživatel, sledovat jde hned
    FOLLOWERS, // soukromý účet: jen schválení sledující (sledování je žádost)
    PRIVATE;   // jen já: nikdo kromě vlastníka

    // jediné místo, kde se rozhoduje o přístupu k cizímu profilu
    public boolean allows(boolean isOwner, boolean approvedFollower) {
        return isOwner || this == PUBLIC || (this == FOLLOWERS && approvedFollower);
    }
}
