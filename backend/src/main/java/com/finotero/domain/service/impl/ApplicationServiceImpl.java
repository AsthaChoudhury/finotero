package com.finotero.domain.service.impl;

import com.finotero.domain.dto.*;
import com.finotero.domain.dto.application.ApplicationResponseDto;
import com.finotero.domain.dto.application.ChangeApplicationStatusRequestDto;
import com.finotero.domain.dto.application.CreateApplicationRequestDto;
import com.finotero.domain.dto.application.StageHistoryResponseDto;
import com.finotero.domain.dto.application.UpdateApplicationRequestDto;
import com.finotero.domain.entity.*;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.mapper.ApplicationMapper;
import com.finotero.domain.repository.*;
import com.finotero.domain.service.ApplicationService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
@Transactional
public class ApplicationServiceImpl implements ApplicationService {

        private final ApplicationRepository applicationRepository;
        private final ApplicationStageHistoryRepository historyRepository;
        private final CustomerRepository customerRepository;
        private final LenderRepository lenderRepository;
        private final ProductRepository productRepository;
        private final ApplicationMapper applicationMapper;

        // Transition Validation Map
        private static final Map<ApplicationStatus, Set<ApplicationStatus>> ALLOWED_TRANSITIONS = new EnumMap<>(
                        ApplicationStatus.class);

        static {
                ALLOWED_TRANSITIONS.put(ApplicationStatus.MEETING,
                                Set.of(ApplicationStatus.MANDATE, ApplicationStatus.HOLD,
                                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.MANDATE,
                                Set.of(ApplicationStatus.DOCS, ApplicationStatus.HOLD,
                                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.DOCS, Set.of(ApplicationStatus.LOGIN, ApplicationStatus.HOLD,
                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.LOGIN,
                                Set.of(ApplicationStatus.FEEDBACK, ApplicationStatus.QUERIES,
                                                ApplicationStatus.HOLD, ApplicationStatus.REJECTED,
                                                ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.FEEDBACK,
                                Set.of(ApplicationStatus.QUERIES, ApplicationStatus.PD,
                                                ApplicationStatus.HOLD, ApplicationStatus.REJECTED,
                                                ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.QUERIES,
                                Set.of(ApplicationStatus.FEEDBACK, ApplicationStatus.PD,
                                                ApplicationStatus.HOLD, ApplicationStatus.REJECTED,
                                                ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.PD,
                                Set.of(ApplicationStatus.LEGAL, ApplicationStatus.SANCTION,
                                                ApplicationStatus.HOLD, ApplicationStatus.REJECTED,
                                                ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.LEGAL,
                                Set.of(ApplicationStatus.SANCTION, ApplicationStatus.HOLD,
                                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.SANCTION, Set.of(ApplicationStatus.TS, ApplicationStatus.HOLD,
                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.TS, Set.of(ApplicationStatus.DISBPEND, ApplicationStatus.HOLD,
                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.DISBPEND,
                                Set.of(ApplicationStatus.DISBURSED, ApplicationStatus.HOLD,
                                                ApplicationStatus.REJECTED, ApplicationStatus.CUSTREJ));
                ALLOWED_TRANSITIONS.put(ApplicationStatus.HOLD,
                                Set.of(ApplicationStatus.MEETING, ApplicationStatus.MANDATE, ApplicationStatus.DOCS,
                                                ApplicationStatus.LOGIN, ApplicationStatus.FEEDBACK,
                                                ApplicationStatus.QUERIES,
                                                ApplicationStatus.PD, ApplicationStatus.LEGAL,
                                                ApplicationStatus.SANCTION, ApplicationStatus.TS,
                                                ApplicationStatus.DISBPEND, ApplicationStatus.REJECTED,
                                                ApplicationStatus.CUSTREJ));
        }

        public ApplicationServiceImpl(ApplicationRepository applicationRepository,
                        ApplicationStageHistoryRepository historyRepository,
                        CustomerRepository customerRepository,
                        LenderRepository lenderRepository,
                        ProductRepository productRepository,
                        ApplicationMapper applicationMapper) {
                this.applicationRepository = applicationRepository;
                this.historyRepository = historyRepository;
                this.customerRepository = customerRepository;
                this.lenderRepository = lenderRepository;
                this.productRepository = productRepository;
                this.applicationMapper = applicationMapper;
        }

        @Override
        @Transactional(readOnly = true)
        public Page<ApplicationResponseDto> getApplications(UUID orgId, ApplicationStatus status, Pageable pageable) {
                if (status != null) {
                        return applicationRepository
                                        .findAllByOrganizationIdAndStatusAndDeletedAtIsNull(orgId, status, pageable)
                                        .map(applicationMapper::toDto);
                }
                return applicationRepository.findAllByOrganizationIdAndDeletedAtIsNull(orgId, pageable)
                                .map(applicationMapper::toDto);
        }

        @Override
        @Transactional(readOnly = true)
        public ApplicationResponseDto getApplicationById(UUID id, UUID orgId) {
                Application app = applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(id, orgId)
                                .orElseThrow(() -> new EntityNotFoundException("Application not found: " + id));
                return applicationMapper.toDto(app);
        }

        @Override
        public ApplicationResponseDto createApplication(CreateApplicationRequestDto dto, UUID orgId, UUID userId) {
                Customer customer = customerRepository.findByIdAndOrganizationId(dto.customerId(), orgId)
                                .orElseThrow(() -> new EntityNotFoundException(
                                                "Customer not found or invalid organization"));

                Lender lender = lenderRepository.findByIdAndOrganizationId(dto.lenderId(), orgId)
                                .orElseThrow(() -> new EntityNotFoundException(
                                                "Lender not found or invalid organization"));

                Product product = productRepository.findByIdAndOrganizationId(dto.productId(), orgId)
                                .orElseThrow(() -> new EntityNotFoundException(
                                                "Product not found or invalid organization"));

                if (applicationRepository.existsActiveApplication(customer.getId(), lender.getId(), orgId)) {
                        throw new IllegalArgumentException(
                                        "An active application already exists for this customer and lender.");
                }

                Application app = new Application();
                app.setOrganizationId(orgId);
                app.setCustomer(customer);
                app.setLender(lender);
                app.setProduct(product);
                app.setStatus(ApplicationStatus.MEETING);
                app.setLoggedAmount(dto.loggedAmount());
                app.setLenderRemarks(dto.lenderRemarks());
                app.setNextAction(dto.nextAction());
                app.setNextActionDate(dto.nextActionDate());
                app.setCreatedBy(userId);

                Application savedApp = applicationRepository.save(app);

                recordHistory(savedApp.getId(), null, ApplicationStatus.MEETING, "Initial creation", userId);

                return applicationMapper.toDto(savedApp);
        }

        @Override
        public ApplicationResponseDto updateApplication(UUID id, UpdateApplicationRequestDto dto, UUID orgId,
                        UUID userId) {
                Application app = applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(id, orgId)
                                .orElseThrow(() -> new EntityNotFoundException("Application not found: " + id));

                app.setLenderRemarks(dto.lenderRemarks());
                app.setLoggedAmount(dto.loggedAmount());
                app.setSanctionedAmount(dto.sanctionedAmount());
                app.setNextAction(dto.nextAction());
                app.setNextActionDate(dto.nextActionDate());
                app.setSnoozeUntil(dto.snoozeUntil());
                app.setUpdatedBy(userId);

                return applicationMapper.toDto(applicationRepository.save(app));
        }

        @Override
        public ApplicationResponseDto changeStatus(UUID id, ChangeApplicationStatusRequestDto dto, UUID orgId,
                        UUID userId) {
                Application app = applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(id, orgId)
                                .orElseThrow(() -> new EntityNotFoundException("Application not found: " + id));

                ApplicationStatus currentStatus = app.getStatus();
                ApplicationStatus newStatus = dto.newStatus();

                Set<ApplicationStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(currentStatus,
                                Collections.emptySet());
                if (!allowed.contains(newStatus)) {
                        throw new IllegalArgumentException(
                                        "Invalid status transition from " + currentStatus + " to " + newStatus);
                }

                app.setStatus(newStatus);
                app.setStageAt(OffsetDateTime.now());
                app.setUpdatedBy(userId);

                recordHistory(app.getId(), currentStatus, newStatus, dto.reason(), userId);

                return applicationMapper.toDto(applicationRepository.save(app));
        }

        @Override
        public void deleteApplication(UUID id, UUID orgId, UUID userId) {
                Application app = applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(id, orgId)
                                .orElseThrow(() -> new EntityNotFoundException("Application not found: " + id));

                app.setDeletedAt(OffsetDateTime.now());
                app.setUpdatedBy(userId);
                applicationRepository.save(app);
        }

        @Override
        @Transactional(readOnly = true)
        public List<StageHistoryResponseDto> getStageHistory(UUID id, UUID orgId) {
                // Ensure org ownership
                getApplicationById(id, orgId);
                return historyRepository.findByApplicationIdOrderByChangedAtDesc(id)
                                .stream()
                                .map(applicationMapper::toHistoryDto)
                                .toList();
        }

        private void recordHistory(UUID appId, ApplicationStatus from, ApplicationStatus to, String reason,
                        UUID userId) {
                ApplicationStageHistory history = new ApplicationStageHistory();
                history.setApplicationId(appId);
                history.setFromStatus(from);
                history.setToStatus(to);
                history.setReason(reason);
                history.setChangedBy(userId);
                historyRepository.save(history);
        }
}