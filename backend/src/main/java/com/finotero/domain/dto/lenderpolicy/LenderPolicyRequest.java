package com.finotero.domain.dto.lenderpolicy;

import com.finotero.domain.enums.PolicyKind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The version is the one the change was made on. It is not used when adding a policy. */
public record LenderPolicyRequest(
        @NotNull UUID lenderId,
        @NotBlank @Size(max = 80) String name,
        @NotNull PolicyKind kind,
        @NotNull @Size(max = 50) List<@NotNull UUID> productIds,
        @NotNull Map<String, Object> criteria,
        @NotNull LocalDate policyDate,
        @Size(max = 200) String source,
        @Size(max = 1000) String notes,
        Long version) {
}
