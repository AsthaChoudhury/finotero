package com.finotero.domain.dto.lenderplan;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** Replaces every editable field. The lender and kind of a plan never change. */
public record LenderPlanUpdateRequest(
        LocalDate dueOn,
        @Size(max = 200, message = "Note can be at most 200 characters") String note,
        @Pattern(regexp = "|bank|nbfc|fintech|fund|other", message = "Invalid lender type") String type,
        @Pattern(regexp = "|reached|talks|empanelled", message = "Invalid outreach status") String status,
        LocalDate doneOn) {
}
