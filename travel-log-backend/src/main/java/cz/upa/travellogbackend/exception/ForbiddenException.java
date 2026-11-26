package cz.upa.travellogbackend.exception;

/*
výjimka pro pokus o práci s cizím záznamem (např. cizí cestou nebo fotkou)
GlobalExceptionHandler ji převádí na odpověď 403 Forbidden
*/
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
