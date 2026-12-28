package com.finotero.domain.service.impl;

import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.company.CompanyResponse;
import com.finotero.domain.dto.company.CreditProfileRequest;
import com.finotero.domain.entity.Company;
import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.BusinessTypes;
import com.finotero.domain.enums.CreditRatings;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.ApplicationRepository;
import com.finotero.domain.repository.CompanyRepository;
import com.finotero.domain.repository.DealRepository;
import com.finotero.domain.repository.OrganizationRepository;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.service.CompanyService;
import com.finotero.domain.service.importing.RowResolver;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class CompanyServiceImpl implements CompanyService {

    private final CompanyRepository companyRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final DealRepository dealRepository;
    private final ApplicationRepository applicationRepository;
    private final CompanyMerger merger;

    public CompanyServiceImpl(CompanyRepository companyRepository,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            DealRepository dealRepository,
            ApplicationRepository applicationRepository,
            CompanyMerger merger) {
        this.companyRepository = companyRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.dealRepository = dealRepository;
        this.applicationRepository = applicationRepository;
        this.merger = merger;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyResponse> getAllCompanies(UUID orgId, UUID userId, boolean isAdmin) {
        List<Company> companies = isAdmin
                ? companyRepository.findAllByOrganizationId(orgId)
                : companyRepository.findAllVisibleToAgent(orgId, userId);
        return companies.stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyResponse getCompanyById(UUID id, UUID orgId, UUID userId, boolean isAdmin) {
        Company company = companyRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", id));
        if (!isAdmin && !companyRepository.isVisibleToAgent(id, orgId, userId)) {
            throw new ResourceNotFoundException("Company", "id", id);
        }
        return mapToResponse(company);
    }

    @Override
    @Transactional
    public CompanyResponse createCompany(CompanyRequest request, UUID orgId, UUID userId) {
        Organization organization = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", orgId));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Company company = new Company();
        company.setOrganization(organization);
        company.setCreatedBy(currentUser);
        company.setUpdatedBy(currentUser);

        mapRequestToEntity(request, company);

        Company saved = companyRepository.save(company);
        return mapToResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse updateCompany(UUID id, CompanyRequest request, UUID orgId, UUID userId,
            boolean isAdmin) {
        Company company = lockForEdit(id, orgId, userId, isAdmin);
        String oldName = company.getName();
        mapRequestToEntity(request, company);
        company.setFormerNames(formerNamesAfterRename(oldName, company.getName(), company.getFormerNames()));
        company.setUpdatedBy(currentUser(userId));

        return mapToResponse(companyRepository.save(company));
    }

    @Override
    @Transactional
    public CompanyResponse setFormerNames(UUID id, List<String> names, UUID orgId, UUID userId, boolean isAdmin) {
        Company company = lockForEdit(id, orgId, userId, isAdmin);
        Map<String, String> byKey = new LinkedHashMap<>();
        for (String raw : names) {
            String name = raw.strip();
            String key = RowResolver.normalize(name);
            if (key.isEmpty()) {
                throw new BadRequestException("A former name cannot be blank");
            }
            if (key.equals(RowResolver.normalize(company.getName()))) {
                throw new BadRequestException(name + " is the customer's current name");
            }
            byKey.putIfAbsent(key, name);
        }
        company.setFormerNames(new ArrayList<>(byKey.values()));
        company.setUpdatedBy(currentUser(userId));
        return mapToResponse(companyRepository.save(company));
    }

    /** Loads the customer for a change, holding its row so two renames at once cannot lose a former name. */
    private Company lockForEdit(UUID id, UUID orgId, UUID userId, boolean isAdmin) {
        companyRepository.lockActive(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", id));
        if (!isAdmin && !dealRepository.existsAssignedForCompany(id, orgId, userId)) {
            throw new AccessDeniedException("You can only edit customers you have a deal with");
        }
        return companyRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", id));
    }

    private User currentUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
    }

    /** Adds the old name and drops the new one. A change of case or spacing only is not a rename. */
    private static List<String> formerNamesAfterRename(String oldName, String newName, List<String> former) {
        String oldKey = RowResolver.normalize(oldName);
        String newKey = RowResolver.normalize(newName);
        if (oldKey.equals(newKey)) {
            return former;
        }
        List<String> names = new ArrayList<>(former.stream()
                .filter(n -> !RowResolver.normalize(n).equals(newKey) && !RowResolver.normalize(n).equals(oldKey))
                .toList());
        names.add(oldName);
        return names;
    }

    @Override
    @Transactional
    public void softDeleteCompany(UUID id, UUID orgId, UUID userId) {
        Company company = companyRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", id));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        OffsetDateTime now = OffsetDateTime.now();
        applicationRepository.softDeleteByCompanyId(id, now);
        dealRepository.softDeleteByCompanyId(id, now);
        company.setDeletedAt(now);
        company.setUpdatedBy(currentUser);
        companyRepository.save(company);
    }

    @Override
    @Transactional
    public CompanyResponse setBusinessType(UUID id, String businessType, UUID orgId, UUID userId, boolean isAdmin) {
        if (businessType != null && !BusinessTypes.ALL.contains(businessType)) {
            throw new BadRequestException("Unknown business type");
        }
        Company company = lockForEdit(id, orgId, userId, isAdmin);
        company.setBusinessType(businessType);
        company.setUpdatedBy(currentUser(userId));
        return mapToResponse(companyRepository.save(company));
    }

    @Override
    @Transactional
    public CompanyResponse setCreditProfile(UUID id, CreditProfileRequest request, UUID orgId, UUID userId,
            boolean isAdmin) {
        Integer year = request.establishedYear();
        if (year != null && (year < 1800 || year > OffsetDateTime.now().getYear())) {
            throw new BadRequestException("The year established is not valid");
        }
        if (request.creditRating() != null && !CreditRatings.ALL.contains(request.creditRating())) {
            throw new BadRequestException("Unknown credit rating");
        }
        Company company = lockForEdit(id, orgId, userId, isAdmin);
        company.setEstablishedYear(year);
        company.setCreditRating(request.creditRating());
        company.setUpdatedBy(currentUser(userId));
        return mapToResponse(companyRepository.save(company));
    }

    @Override
    @Transactional
    public CompanyResponse mergeCompany(UUID targetId, UUID sourceId, UUID orgId, UUID userId) {
        if (targetId.equals(sourceId)) {
            throw new BadRequestException("Choose two different customers to merge");
        }
        // Always in the same order, so merging A into B and B into A at once cannot deadlock.
        Stream.of(targetId, sourceId).sorted().forEach(id -> companyRepository.lockActive(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", "id", id)));
        Company target = companyRepository.findByIdAndOrganizationId(targetId, orgId).orElseThrow();
        Company source = companyRepository.findByIdAndOrganizationId(sourceId, orgId).orElseThrow();

        merger.moveAll(sourceId, targetId, orgId, userId);

        User currentUser = currentUser(userId);
        target.setFormerNames(formerNamesAfterMerge(target, source));
        if (isBlank(target.getContactEmail())) {
            target.setContactEmail(source.getContactEmail());
        }
        if (isBlank(target.getContactPhone())) {
            target.setContactPhone(source.getContactPhone());
        }
        if (target.getBusinessType() == null) {
            target.setBusinessType(source.getBusinessType());
        }
        if (target.getEstablishedYear() == null) {
            target.setEstablishedYear(source.getEstablishedYear());
        }
        if (target.getCreditRating() == null) {
            target.setCreditRating(source.getCreditRating());
        }
        target.setUpdatedBy(currentUser);
        source.setMergedIntoId(targetId);
        source.setDeletedAt(OffsetDateTime.now());
        source.setUpdatedBy(currentUser);
        companyRepository.save(source);
        return mapToResponse(companyRepository.save(target));
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    /** Both customers' former names and the merged one's name, each once, without the name being kept. */
    private static List<String> formerNamesAfterMerge(Company target, Company source) {
        Map<String, String> byKey = new LinkedHashMap<>();
        Stream.of(target.getFormerNames(), source.getFormerNames(), List.of(source.getName()))
                .flatMap(List::stream)
                .forEach(n -> byKey.putIfAbsent(RowResolver.normalize(n), n));
        byKey.remove(RowResolver.normalize(target.getName()));
        return new ArrayList<>(byKey.values());
    }

    private void mapRequestToEntity(CompanyRequest request, Company company) {
        company.setName(request.name().strip());
        company.setEntityType(request.entityType());
        company.setContactEmail(request.contactEmail());
        company.setContactPhone(request.contactPhone());
    }

    private CompanyResponse mapToResponse(Company company) {
        return new CompanyResponse(
                company.getId(),
                company.getOrganization().getId(),
                company.getName(),
                List.copyOf(company.getFormerNames()),
                company.getEntityType(),
                company.getBusinessType(),
                company.getEstablishedYear(),
                company.getCreditRating(),
                company.getContactEmail(),
                company.getContactPhone(),
                company.getCreatedAt(),
                company.getUpdatedAt());
    }
}
