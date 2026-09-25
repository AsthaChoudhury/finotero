package com.finotero.domain.service.impl;

import com.finotero.domain.dto.application.ApplicationResponseDto;
import com.finotero.domain.dto.application.ChangeApplicationStatusRequestDto;
import com.finotero.domain.dto.application.CreateApplicationRequestDto;
import com.finotero.domain.entity.Application;
import com.finotero.domain.entity.Deal;
import com.finotero.domain.entity.Lender;
import com.finotero.domain.entity.Product;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.mapper.ApplicationMapper;
import com.finotero.domain.repository.*;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceImplTest {

        @Mock
        private ApplicationRepository applicationRepository;
        @Mock
        private ApplicationStageHistoryRepository historyRepository;
        @Mock
        private DealRepository dealRepository;
        @Mock
        private LenderRepository lenderRepository;
        @Mock
        private ProductRepository productRepository;
        @Mock
        private ApplicationMapper applicationMapper;

        @InjectMocks
        private ApplicationServiceImpl applicationService;

        private UUID orgId;
        private UUID userId;
        private UUID dealId;
        private UUID lenderId;
        private UUID productId;

        @BeforeEach
        void setUp() {
                orgId = UUID.randomUUID();
                userId = UUID.randomUUID();
                dealId = UUID.randomUUID();
                lenderId = UUID.randomUUID();
                productId = UUID.randomUUID();
        }

        @Test
        @DisplayName("Create Application - Success")
        void createApplication_Success() {
                UUID appId = UUID.randomUUID(); // Define the UUID here

                CreateApplicationRequestDto dto = new CreateApplicationRequestDto(
                                dealId, lenderId, productId, new BigDecimal("50000.00"), "Remarks", "Call client",
                                LocalDate.now().plusDays(2));

                Deal deal = new Deal();
                deal.setId(dealId);

                Lender lender = new Lender();
                lender.setId(lenderId);

                Product product = new Product();
                product.setId(productId);

                Application savedApp = new Application();
                savedApp.setId(appId);
                savedApp.setStatus(ApplicationStatus.MEETING);

                ApplicationResponseDto expectedResponse = new ApplicationResponseDto(
                                appId, dealId, UUID.randomUUID(), "Acme Corp", lenderId, "Bank A", productId, "Home Loan",
                                ApplicationStatus.MEETING, null, null, new BigDecimal("50000.00"), null, null,
                                "Remarks", "Call client", LocalDate.now().plusDays(2), null, null, null);

                when(dealRepository.findByIdAndOrganizationId(dealId, orgId)).thenReturn(Optional.of(deal));
                when(lenderRepository.findByIdAndOrganizationId(lenderId, orgId)).thenReturn(Optional.of(lender));
                when(productRepository.findByIdAndOrganizationId(productId, orgId)).thenReturn(Optional.of(product));
                when(applicationRepository.existsActiveApplication(dealId, lenderId, productId, orgId))
                                .thenReturn(false);
                when(applicationRepository.save(any(Application.class))).thenReturn(savedApp);
                when(applicationMapper.toDto(savedApp)).thenReturn(expectedResponse);

                ApplicationResponseDto result = applicationService.createApplication(dto, orgId, userId, true);

                assertThat(result).isNotNull();
                assertThat(result.id()).isEqualTo(appId); // FIX: changed 1L to appId
                assertThat(result.status()).isEqualTo(ApplicationStatus.MEETING);
                verify(historyRepository, times(1)).save(any());
        }

        @Test
        @DisplayName("Change Status - Valid Transition (MEETING -> MANDATE)")
        void changeStatus_ValidTransition() {
                Application app = new Application();
                app.setId(UUID.randomUUID());
                app.setStatus(ApplicationStatus.MEETING);
                app.setDeal(adminAssignedDeal());

                ChangeApplicationStatusRequestDto dto = new ChangeApplicationStatusRequestDto(ApplicationStatus.MANDATE,
                                "Client agreed");

                ApplicationResponseDto expectedResponse = new ApplicationResponseDto(
                                UUID.randomUUID(), dealId, UUID.randomUUID(), "Acme Corp", lenderId, "Bank A", productId,
                                "Home Loan", ApplicationStatus.MANDATE, null, null, null, null, null, null, null, null,
                                null, null, null);

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(app.getId(), orgId))
                                .thenReturn(Optional.of(app));
                when(applicationRepository.save(app)).thenReturn(app);
                when(applicationMapper.toDto(app)).thenReturn(expectedResponse);

                ApplicationResponseDto result = applicationService.changeStatus(app.getId(), dto, orgId, userId, true);

                assertThat(result.status()).isEqualTo(ApplicationStatus.MANDATE);
                verify(historyRepository, times(1)).save(any());
        }

        @Test
        @DisplayName("Change Status - Invalid Transition throws IllegalArgumentException")
        void changeStatus_InvalidTransition_ThrowsException() {
                Application app = new Application();
                app.setId(UUID.randomUUID());
                app.setStatus(ApplicationStatus.MEETING);
                app.setDeal(adminAssignedDeal());

                // Transition MEETING directly to DISBURSED is invalid
                ChangeApplicationStatusRequestDto dto = new ChangeApplicationStatusRequestDto(
                                ApplicationStatus.DISBURSED,
                                "Invalid step");

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(app.getId(), orgId))
                                .thenReturn(Optional.of(app));

                assertThatThrownBy(() -> applicationService.changeStatus(app.getId(), dto, orgId, userId, true))
                                .isInstanceOf(IllegalArgumentException.class)
                                .hasMessageContaining("Invalid status transition from MEETING to DISBURSED");
        }

        @Test
        @DisplayName("Get Application By ID - Not Found throws EntityNotFoundException")
        void getApplicationById_NotFound_ThrowsException() {
                UUID missingAppId = UUID.randomUUID();

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(missingAppId, orgId))
                                .thenReturn(Optional.empty());

                assertThatThrownBy(() -> applicationService.getApplicationById(missingAppId, orgId, userId, true))
                                .isInstanceOf(EntityNotFoundException.class)
                                .hasMessageContaining("Application not found: " + missingAppId);
        }

        private Deal adminAssignedDeal() {
                // Only used with isAdmin=true in these tests, so assignment doesn't matter,
                // but Application.getDeal() must not be null when assertVisible() runs.
                return new Deal();
        }
}
