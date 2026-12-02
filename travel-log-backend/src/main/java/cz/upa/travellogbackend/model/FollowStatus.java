package cz.upa.travellogbackend.model;

/*
stav sledování: APPROVED = sleduje (u veřejného účtu hned, u soukromého po schválení), REQUESTED = žádost čeká na schválení
*/
public enum FollowStatus {
    APPROVED,
    REQUESTED
}
