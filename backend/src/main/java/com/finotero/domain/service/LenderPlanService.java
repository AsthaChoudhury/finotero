package com.finotero.domain.service;

import com.finotero.domain.dto.lenderplan.LenderPlanImportRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanImportResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanRequest;
import com.finotero.domain.dto.lenderplan.LenderPlanResponse;
import com.finotero.domain.dto.lenderplan.LenderPlanUpdateRequest;

import java.util.List;
import java.util.UUID;

public interface LenderPlanService {
    List<LenderPlanResponse> getPlans(UUID orgId);

    /** Adds a plan, or updates the due date and note of the one already open for this lender and kind. */
    LenderPlanResponse savePlan(LenderPlanRequest request, UUID orgId, UUID userId);

    LenderPlanResponse updatePlan(UUID id, LenderPlanUpdateRequest request, UUID orgId);

    void deletePlan(UUID id, UUID orgId);

    /** Takes in plans once kept in a browser. What the server already has wins, so it is safe to repeat. */
    LenderPlanImportResponse importPlans(LenderPlanImportRequest request, UUID orgId, UUID userId);
}
