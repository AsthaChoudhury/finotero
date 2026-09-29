package com.finotero.domain.dto.application;

import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

// lenderId / productId: null leaves the file's lender or product unchanged.
public record UpdateApplicationRequestDto(
        String lenderRemarks,
        @DecimalMin("0.00") BigDecimal loggedAmount,
        @DecimalMin("0.00") BigDecimal sanctionedAmount,
        String nextAction,
        LocalDate nextActionDate,
        LocalDate snoozeUntil,
        UUID lenderId,
        UUID productId) {
}