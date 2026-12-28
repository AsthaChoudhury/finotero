package com.finotero.domain.dto.lenderplan;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record LenderPlanResponse(
        UUID id,
        UUID lenderId,
        String lenderName,
        String kind,
        LocalDate dueOn,
        String note,
        String type,
        String status,
        LocalDate doneOn,
        OffsetDateTime createdAt) {
}
