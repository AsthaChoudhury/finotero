package com.finotero.domain.dto.companystar;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CompanyStarOrderRequest(@NotNull @Size(max = 1000) List<@NotNull UUID> companyIds) {
}
