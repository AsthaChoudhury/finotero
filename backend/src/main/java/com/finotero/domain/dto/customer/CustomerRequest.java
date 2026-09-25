package com.finotero.domain.dto.customer;

import com.finotero.domain.enums.EntityType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CustomerRequest(
        @NotBlank(message = "Customer name is required") String name,

        @NotNull(message = "Entity type is required") EntityType entityType,

        UUID existingLenderId,
        BigDecimal amountRequested,
        UUID productId,
        String referrer,

        @Email(message = "Invalid email format") String contactEmail,

        String contactPhone,
        LocalDate renewalDate,
        String remarks,
        UUID assignedToId,
        LocalDate mandateDate,
        String status) {
}