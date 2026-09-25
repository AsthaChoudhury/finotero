package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.customer.CustomerRequest;
import com.finotero.domain.dto.customer.CustomerResponse;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CustomerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/customers")
public class CustomerController {

    private final CustomerService customerService;

    public CustomerController(CustomerService customerService) {
        this.customerService = customerService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CustomerResponse>>> getAllCustomers(
            @AuthenticationPrincipal UserPrincipal currentUser) {
        List<CustomerResponse> customers = customerService.getAllCustomers(currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(customers, "Customers retrieved successfully"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<CustomerResponse>> getCustomerById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CustomerResponse customer = customerService.getCustomerById(id, currentUser.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(customer, "Customer retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CustomerResponse>> createCustomer(
            @Valid @RequestBody CustomerRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CustomerResponse customer = customerService.createCustomer(request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(customer, "Customer created successfully"));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<CustomerResponse>> updateCustomer(
            @PathVariable UUID id,
            @Valid @RequestBody CustomerRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CustomerResponse customer = customerService.updateCustomer(id, request, currentUser.getOrganizationId(),
                currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(customer, "Customer updated successfully"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteCustomer(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        customerService.softDeleteCustomer(id, currentUser.getOrganizationId(), currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success(null, "Customer deleted successfully"));
    }
}