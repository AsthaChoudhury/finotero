package com.finotero.domain.exception;

// A request the server understood but won't carry out as asked — mapped to 400
// with the message shown to the user.
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
