package com.finotero.domain.dto.customer;

import com.finotero.domain.enums.EntityType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record CustomerResponse(
        UUID id,
        UUID organizationId,
        String name,
        EntityType entityType,
        UUID existingLenderId,
        BigDecimal amountRequested,
        UUID productId,
        String referrer,
        String contactEmail,
        String contactPhone,
        LocalDate renewalDate,
        String remarks,
        String driveFolderId,
        String driveFolderUrl,
        UUID assignedToId,
        OffsetDateTime assignedAt,
        UUID assignedById,
        LocalDate mandateDate,
        String status,
        Long version,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {
}