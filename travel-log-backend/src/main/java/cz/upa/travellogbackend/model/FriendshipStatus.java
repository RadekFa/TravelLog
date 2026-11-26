package cz.upa.travellogbackend.model;

/*
stav vztahu mezi dvěma uživateli
odmítnutá nebo zrušená žádost se nemaže stavem, ale odstraněním záznamu
*/
public enum FriendshipStatus {
    PENDING,  // žádost čeká na přijetí adresátem
    ACCEPTED  // uživatelé jsou přátelé
}
