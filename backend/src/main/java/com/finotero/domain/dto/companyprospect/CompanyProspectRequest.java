package com.finotero.domain.dto.companyprospect;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CompanyProspectRequest(
        @NotBlank(message = "Name is required") @Size(max = 80) String name,
        @Pattern(regexp = "lender|investor|buyer|partner", message = "Invalid type") String kind,
        @Size(max = 200) String note) {
}
