package com.finotero.domain.service.impl;

import com.finotero.domain.dto.companyfacility.CompanyFacilityRequest;
import com.finotero.domain.dto.companyfacility.CompanyFacilityResponse;
import com.finotero.domain.entity.CompanyFacility;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CompanyFacilityRepository;
import com.finotero.domain.service.CompanyFacilityService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CompanyFacilityServiceImpl implements CompanyFacilityService {

    private final CompanyFacilityRepository facilityRepository;
    private final CompanyAccess access;

    public CompanyFacilityServiceImpl(CompanyFacilityRepository facilityRepository, CompanyAccess access) {
        this.facilityRepository = facilityRepository;
        this.access = access;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyFacilityResponse> getFacilities(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyFacilityResponse> addFacility(UUID companyId, CompanyFacilityRequest request, UUID orgId,
            UUID userId, boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        CompanyFacility facility = new CompanyFacility(orgId, companyId, userId);
        apply(facility, request);
        facilityRepository.save(facility);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyFacilityResponse> updateFacility(UUID companyId, UUID facilityId,
            CompanyFacilityRequest request, UUID orgId, UUID userId, boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        apply(find(facilityId, companyId, orgId), request);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<CompanyFacilityResponse> deleteFacility(UUID companyId, UUID facilityId, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        find(facilityId, companyId, orgId).setDeletedAt(OffsetDateTime.now());
        return list(companyId, orgId);
    }

    private void startChange(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "loans");
    }

    private static void apply(CompanyFacility facility, CompanyFacilityRequest request) {
        String lender = clean(request.lender());
        if (lender == null) {
            throw new BadRequestException("Lender is required");
        }
        facility.setLender(lender);
        facility.setType(clean(request.type()));
        facility.setSanctioned(request.sanctioned());
        facility.setOutstanding(request.outstanding());
        facility.setEmi(request.emi());
        facility.setRate(request.rate());
        facility.setTenorMonths(request.tenorMonths());
        facility.setMaturityDate(request.maturityDate());
        facility.setSecurity(clean(request.security()));
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.strip().replaceAll("\\s+", " ");
    }

    private CompanyFacility find(UUID facilityId, UUID companyId, UUID orgId) {
        return facilityRepository.findActive(companyId, orgId).stream()
                .filter(f -> f.getId().equals(facilityId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Facility", "id", facilityId));
    }

    private List<CompanyFacilityResponse> list(UUID companyId, UUID orgId) {
        return facilityRepository.findActive(companyId, orgId).stream()
                .map(f -> new CompanyFacilityResponse(f.getId(), f.getLender(), f.getType(), f.getSanctioned(),
                        f.getOutstanding(), f.getEmi(), f.getRate(), f.getTenorMonths(), f.getMaturityDate(),
                        f.getSecurity()))
                .toList();
    }
}
