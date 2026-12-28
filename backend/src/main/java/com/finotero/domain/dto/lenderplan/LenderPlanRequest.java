package com.finotero.domain.dto.lenderplan;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record LenderPlanRequest(
        @NotNull(message = "Lender is required") UUID lenderId,
        @NotNull(message = "Kind is required") @Pattern(regexp = "later|target", message = "Invalid kind") String kind,
        LocalDate dueOn,
        @Size(max = 200, message = "Note can be at most 200 characters") String note) {
}
