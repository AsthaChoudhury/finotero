package com.finotero.domain.dto.deal;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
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

        @Pattern(regexp = "Due|Under discussion|Applied|Renewed|Dropped",
                message = "Invalid renewal status") String renewalStatus,
        @Pattern(regexp = "3day|weekly|fortnight|monthly|off", message = "Invalid cadence") String cadence,
        OffsetDateTime lastStatusAt,

        @Pattern(regexp = "pending|drafted|sent|signed", message = "Invalid mandate status") String mandateStatus,
        BigDecimal mandateFeePct,
        Integer mandateValidityMonths,
        BigDecimal mandateMinFee,

        @Pattern(regexp = "disbursement|sanction", message = "Invalid mandate trigger") String mandateTrigger,

        @Pattern(regexp = "Non-exclusive|Exclusive", message = "Invalid mandate exclusivity") String mandateExclusive,

        String mandateText,
        OffsetDateTime mandateApprovedAt,
        OffsetDateTime mandateSentAt,
        OffsetDateTime mandateFwdAt) {
}
