package com.finotero.domain.dto.lender;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record LenderRequest(
        @NotBlank(message = "Lender name is required") String name,

        String spoc,

        @Email(message = "Invalid email format") String email,

        BigDecimal payoutPct,

        @Pattern(regexp = "pending|drafted|sent|signed|live", message = "Invalid agreement status") String agrStatus,

        String agreementText,
        LocalDate agrDate,
        Integer agrValidityM,
        OffsetDateTime approvedAt,
        OffsetDateTime sentAt,
        OffsetDateTime liveAt) {
}
