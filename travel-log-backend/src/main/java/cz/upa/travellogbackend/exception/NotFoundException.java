package cz.upa.travellogbackend.exception;

/*
výjimka pro požadavek na neexistující záznam
GlobalExceptionHandler ji převádí na odpověď 404 Not Found
*/
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
