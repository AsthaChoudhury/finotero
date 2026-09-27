package com.finotero.domain.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

// Thrown for a missing, expired, or revoked refresh token — distinct from
// BadCredentialsException (wrong email/password at /login) so callers get
// an accurate message instead of GlobalExceptionHandler's hardcoded
// "Invalid email or password".
@ResponseStatus(HttpStatus.UNAUTHORIZED)
public class InvalidTokenException extends RuntimeException {

    public InvalidTokenException(String message) {
        super(message);
    }
}
