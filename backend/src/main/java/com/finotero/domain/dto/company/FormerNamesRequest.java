package com.finotero.domain.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record FormerNamesRequest(
        @NotNull @Size(max = 50, message = "At most 50 former names") List<@NotBlank @Size(max = 255) String> names) {
}
