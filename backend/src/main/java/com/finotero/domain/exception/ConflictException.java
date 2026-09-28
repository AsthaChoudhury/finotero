package com.finotero.domain.exception;

// Clashes with existing data (e.g. an email already in use) — mapped to 409.
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
