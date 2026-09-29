package com.finotero.domain.service;

import com.finotero.domain.dto.deal.DealRequest;
import com.finotero.domain.dto.deal.DealResponse;

import java.util.List;
import java.util.UUID;

public interface DealService {
    // isAdmin sees every deal in the org; an agent only sees deals assigned to them.
    List<DealResponse> getAllDeals(UUID orgId, UUID currentUserId, boolean isAdmin);

    DealResponse getDealById(UUID id, UUID orgId, UUID currentUserId, boolean isAdmin);

    DealResponse createDeal(DealRequest request, UUID orgId, UUID userId, boolean isAdmin);

    // An agent takes an unassigned deal (admins may too).
    DealResponse claimDeal(UUID id, UUID orgId, UUID userId, boolean isAdmin);

    // The assigned agent hands a deal back to the unclaimed pool.
    DealResponse releaseDeal(UUID id, UUID orgId, UUID userId, boolean isAdmin);

    DealResponse updateDeal(UUID id, DealRequest request, UUID orgId, UUID currentUserId, boolean isAdmin);

    void softDeleteDeal(UUID id, UUID orgId, UUID currentUserId, boolean isAdmin);
}
