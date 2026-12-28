package com.finotero.domain.service.impl;

import com.finotero.domain.dto.financialyear.FinancialYearRequest;
import com.finotero.domain.dto.financialyear.FinancialYearResponse;
import com.finotero.domain.entity.FinancialYear;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.FinancialYearRepository;
import com.finotero.domain.service.FinancialYearService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class FinancialYearServiceImpl implements FinancialYearService {

    private final FinancialYearRepository yearRepository;
    private final CompanyAccess access;

    public FinancialYearServiceImpl(FinancialYearRepository yearRepository, CompanyAccess access) {
        this.yearRepository = yearRepository;
        this.access = access;
    }

    @Override
    @Transactional(readOnly = true)
    public List<FinancialYearResponse> getYears(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<FinancialYearResponse> addYear(UUID companyId, FinancialYearRequest request, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        requireFree(request.year(), null, companyId, orgId);
        FinancialYear year = new FinancialYear(orgId, companyId, userId);
        apply(year, request, userId);
        yearRepository.save(year);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<FinancialYearResponse> updateYear(UUID companyId, UUID yearId, FinancialYearRequest request,
            UUID orgId, UUID userId, boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        FinancialYear year = find(yearId, companyId, orgId);
        requireFree(request.year(), yearId, companyId, orgId);
        apply(year, request, userId);
        return list(companyId, orgId);
    }

    @Override
    @Transactional
    public List<FinancialYearResponse> deleteYear(UUID companyId, UUID yearId, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        find(yearId, companyId, orgId).delete(userId);
        return list(companyId, orgId);
    }

    private void startChange(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "figures");
    }

    /** Refuses a year that is already there, so nobody's figures are replaced by accident. */
    private void requireFree(int year, UUID except, UUID companyId, UUID orgId) {
        boolean taken = yearRepository.findActive(companyId, orgId).stream()
                .anyMatch(y -> y.getYear() == year && !y.getId().equals(except));
        if (taken) {
            throw new ConflictException("FY%02d is already on file. Edit that year instead.".formatted(year % 100));
        }
    }

    private static void apply(FinancialYear year, FinancialYearRequest request, UUID userId) {
        String source = request.source() == null || request.source().isBlank() ? null
                : request.source().strip().replaceAll("\\s+", " ");
        year.change(request.year(), request.basis(), source, FinancialFigures.check(request.figures()), userId);
    }

    private FinancialYear find(UUID yearId, UUID companyId, UUID orgId) {
        return yearRepository.findActive(companyId, orgId).stream()
                .filter(y -> y.getId().equals(yearId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Financial year", "id", yearId));
    }

    private List<FinancialYearResponse> list(UUID companyId, UUID orgId) {
        return yearRepository.findActive(companyId, orgId).stream()
                .map(y -> new FinancialYearResponse(y.getId(), y.getYear(), y.getBasis(), y.getSource(),
                        y.getFigures(), y.getUpdatedAt()))
                .toList();
    }
}
