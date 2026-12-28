package com.finotero.domain.dto.lenderpolicy;

import com.finotero.domain.enums.PolicyKind;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record LenderPolicyResponse(
        UUID id,
        UUID lenderId,
        String name,
        PolicyKind kind,
        List<UUID> productIds,
        Map<String, Object> criteria,
        LocalDate policyDate,
        String source,
        String notes,
        long version,
        OffsetDateTime updatedAt) {
}
