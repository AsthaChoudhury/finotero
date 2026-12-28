package com.finotero.domain.dto.lenderplan;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record LenderPlanImportRequest(
        @NotNull(message = "Plans are required") @Size(max = 2000, message = "Too many plans in one import")
        List<@NotNull @Valid Item> plans) {

    public record Item(
            @NotBlank(message = "Lender name is required") String lenderName,
            @NotNull(message = "Kind is required")
            @Pattern(regexp = "later|target", message = "Invalid kind") String kind,
            LocalDate dueOn,
            @Size(max = 200, message = "Note can be at most 200 characters") String note,
            @Pattern(regexp = "|bank|nbfc|fintech|fund|other", message = "Invalid lender type") String type,
            @Pattern(regexp = "|reached|talks|empanelled", message = "Invalid outreach status") String status,
            LocalDate doneOn,
            LocalDate addedOn) {
    }
}
