package com.finotero.domain.dto.company;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

/** The customer to fold into the one in the address. */
public record MergeCompanyRequest(@NotNull(message = "Choose the customer to merge in") UUID sourceId) {
}
