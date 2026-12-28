package com.finotero.domain.dto.application;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** An empty list clears them. */
public record DeclineRequest(@NotNull @Size(max = 18) List<@NotNull String> reasons, @Size(max = 300) String note) {
}
