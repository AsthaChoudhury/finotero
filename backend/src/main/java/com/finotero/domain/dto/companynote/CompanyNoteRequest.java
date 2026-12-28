package com.finotero.domain.dto.companynote;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CompanyNoteRequest(@NotBlank @Size(max = 1500) String text, boolean pinned) {
}
