package com.finotero.domain.dto.application;

import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateApplicationRequestDto(
        String lenderRemarks,
        @DecimalMin("0.00") BigDecimal loggedAmount,
        @DecimalMin("0.00") BigDecimal sanctionedAmount,
        String nextAction,
        LocalDate nextActionDate,
        LocalDate snoozeUntil) {
}