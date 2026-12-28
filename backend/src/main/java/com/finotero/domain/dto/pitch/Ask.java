package com.finotero.domain.dto.pitch;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.UUID;

/** What a one-pager asks for, in crore. Without an application it is the deal's own ask, for any lender. */
public record Ask(
        @NotNull UUID dealId,
        UUID applicationId,
        @Positive @Digits(integer = 10, fraction = 4) BigDecimal amount,
        boolean upTo,
        @Size(max = 80) String product,
        @Size(max = 40) String tenor,
        @Size(max = 120) String purpose,
        @Size(max = 160) String security) {
}
