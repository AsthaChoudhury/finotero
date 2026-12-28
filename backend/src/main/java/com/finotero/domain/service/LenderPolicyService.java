package com.finotero.domain.service;

import com.finotero.domain.dto.lenderpolicy.LenderEvidence;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyRequest;
import com.finotero.domain.dto.lenderpolicy.LenderPolicyResponse;

import java.util.List;
import java.util.UUID;

public interface LenderPolicyService {

    List<LenderPolicyResponse> getPolicies(UUID orgId);

    LenderPolicyResponse addPolicy(LenderPolicyRequest request, UUID orgId, UUID userId);

    LenderPolicyResponse updatePolicy(UUID id, LenderPolicyRequest request, UUID orgId, UUID userId);

    void deletePolicy(UUID id, UUID orgId, UUID userId);

    /** What every past file in the organisation says about each lender, for matching one customer. */
    List<LenderEvidence> getEvidence(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);
}
