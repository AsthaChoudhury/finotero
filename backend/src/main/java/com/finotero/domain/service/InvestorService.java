package com.finotero.domain.service;

import com.finotero.domain.dto.investor.InvestorRequest;
import com.finotero.domain.dto.investor.InvestorResponse;

import java.util.List;
import java.util.UUID;

public interface InvestorService {

    List<InvestorResponse> getInvestors(UUID orgId);

    InvestorResponse addInvestor(InvestorRequest request, UUID orgId, UUID userId);

    InvestorResponse updateInvestor(UUID id, InvestorRequest request, UUID orgId, UUID userId);

    /** Takes it off the list. The record is kept. */
    void deleteInvestor(UUID id, UUID orgId, UUID userId);
}
