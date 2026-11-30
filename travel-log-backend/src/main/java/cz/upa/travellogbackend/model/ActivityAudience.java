package cz.upa.travellogbackend.model;

/*
komu se zobrazují nové cesty a úspěchy uživatele v přehledu Aktivita
sdílení se všemi platí jen s veřejným profilem (viz UserSettingRepository.findSharingWithEveryone)
*/
public enum ActivityAudience {
    ONLY_ME,  // nikomu – cesty zůstávají jen na profilu (podle soukromí profilu)
    FRIENDS,  // jen přijatým přátelům (podle soukromí profilu)
    EVERYONE  // i ostatním cestovatelům v přehledu „Vše“
}
