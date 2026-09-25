package com.finotero.domain.dto.deal;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record DealRequest(
        @NotNull(message = "Company is required") UUID companyId,

        UUID existingLenderId,
        BigDecimal amountRequested,
        UUID productId,
        String referrer,
        LocalDate renewalDate,
        String remarks,
        UUID assignedToId,
        LocalDate mandateDate,
        String status) {
}
