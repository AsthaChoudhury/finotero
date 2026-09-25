package com.finotero.domain.service.impl;

import com.finotero.domain.dto.application.ApplicationResponseDto;
import com.finotero.domain.dto.application.ChangeApplicationStatusRequestDto;
import com.finotero.domain.dto.application.CreateApplicationRequestDto;
import com.finotero.domain.entity.Application;
import com.finotero.domain.entity.Customer;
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
        private CustomerRepository customerRepository;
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
        private UUID customerId;
        private UUID lenderId;
        private UUID productId;

        @BeforeEach
        void setUp() {
                orgId = UUID.randomUUID();
                userId = UUID.randomUUID();
                customerId = UUID.randomUUID();
                lenderId = UUID.randomUUID();
                productId = UUID.randomUUID();
        }

        @Test
        @DisplayName("Create Application - Success")
        void createApplication_Success() {
                UUID appId = UUID.randomUUID(); // Define the UUID here

                CreateApplicationRequestDto dto = new CreateApplicationRequestDto(
                                customerId, lenderId, productId, new BigDecimal("50000.00"), "Remarks", "Call client",
                                LocalDate.now().plusDays(2));

                Customer customer = new Customer();
                customer.setId(customerId);

                Lender lender = new Lender();
                lender.setId(lenderId);

                Product product = new Product();
                product.setId(productId);

                Application savedApp = new Application();
                savedApp.setId(appId);
                savedApp.setStatus(ApplicationStatus.MEETING);

                ApplicationResponseDto expectedResponse = new ApplicationResponseDto(
                                appId, customerId, "John Doe", lenderId, "Bank A", productId, "Home Loan",
                                ApplicationStatus.MEETING, null, null, new BigDecimal("50000.00"), null, null,
                                "Remarks", "Call client", LocalDate.now().plusDays(2), null, null, null);

                when(customerRepository.findByIdAndOrganizationId(customerId, orgId)).thenReturn(Optional.of(customer));
                when(lenderRepository.findByIdAndOrganizationId(lenderId, orgId)).thenReturn(Optional.of(lender));
                when(productRepository.findByIdAndOrganizationId(productId, orgId)).thenReturn(Optional.of(product));
                when(applicationRepository.existsActiveApplication(customerId, lenderId, orgId)).thenReturn(false);
                when(applicationRepository.save(any(Application.class))).thenReturn(savedApp);
                when(applicationMapper.toDto(savedApp)).thenReturn(expectedResponse);

                ApplicationResponseDto result = applicationService.createApplication(dto, orgId, userId);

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

                ChangeApplicationStatusRequestDto dto = new ChangeApplicationStatusRequestDto(ApplicationStatus.MANDATE,
                                "Client agreed");

                ApplicationResponseDto expectedResponse = new ApplicationResponseDto(
                                UUID.randomUUID(), customerId, "John Doe", lenderId, "Bank A", productId, "Home Loan",
                                ApplicationStatus.MANDATE, null, null, null, null, null, null, null, null, null, null,
                                null);

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(app.getId(), orgId))
                                .thenReturn(Optional.of(app));
                when(applicationRepository.save(app)).thenReturn(app);
                when(applicationMapper.toDto(app)).thenReturn(expectedResponse);

                ApplicationResponseDto result = applicationService.changeStatus(app.getId(), dto, orgId, userId);

                assertThat(result.status()).isEqualTo(ApplicationStatus.MANDATE);
                verify(historyRepository, times(1)).save(any());
        }

        @Test
        @DisplayName("Change Status - Invalid Transition throws IllegalArgumentException")
        void changeStatus_InvalidTransition_ThrowsException() {
                Application app = new Application();
                app.setId(UUID.randomUUID());
                app.setStatus(ApplicationStatus.MEETING);

                // Transition MEETING directly to DISBURSED is invalid
                ChangeApplicationStatusRequestDto dto = new ChangeApplicationStatusRequestDto(
                                ApplicationStatus.DISBURSED,
                                "Invalid step");

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(app.getId(), orgId))
                                .thenReturn(Optional.of(app));

                assertThatThrownBy(() -> applicationService.changeStatus(app.getId(), dto, orgId, userId))
                                .isInstanceOf(IllegalArgumentException.class)
                                .hasMessageContaining("Invalid status transition from MEETING to DISBURSED");
        }

        @Test
        @DisplayName("Get Application By ID - Not Found throws EntityNotFoundException")
        void getApplicationById_NotFound_ThrowsException() {
                UUID missingAppId = UUID.randomUUID();

                when(applicationRepository.findByIdAndOrganizationIdAndDeletedAtIsNull(missingAppId, orgId))
                                .thenReturn(Optional.empty());

                assertThatThrownBy(() -> applicationService.getApplicationById(missingAppId, orgId))
                                .isInstanceOf(EntityNotFoundException.class)
                                .hasMessageContaining("Application not found: " + missingAppId);
        }
}