package com.finotero.domain.service.impl;

import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CompanyRepository;
import com.finotero.domain.repository.DealRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

/** Who can see and change what hangs off a customer, such as notes and prospects. */
@Component
class CompanyAccess {

    private final CompanyRepository companyRepository;
    private final DealRepository dealRepository;

    CompanyAccess(CompanyRepository companyRepository, DealRepository dealRepository) {
        this.companyRepository = companyRepository;
        this.dealRepository = dealRepository;
    }

    void requireVisible(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        boolean visible = isAdmin
                ? !companyRepository.filterActive(List.of(companyId), orgId).isEmpty()
                : companyRepository.isVisibleToAgent(companyId, orgId, userId);
        if (!visible) {
            throw new ResourceNotFoundException("Company", "id", companyId);
        }
    }

    /** The same rule as editing the customer. */
    boolean canEdit(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        return isAdmin || dealRepository.existsAssignedForCompany(companyId, orgId, userId);
    }

    /** Checks access, then makes changes to one customer take turns until the transaction ends. */
    void startChange(UUID companyId, UUID orgId, UUID userId, boolean isAdmin, String what) {
        requireVisible(companyId, orgId, userId, isAdmin);
        if (!canEdit(companyId, orgId, userId, isAdmin)) {
            throw new AccessDeniedException("You can only change " + what + " on customers you have a deal with");
        }
        companyRepository.lockActive(companyId, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", companyId));
    }
}
