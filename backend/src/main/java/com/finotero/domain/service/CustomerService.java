package com.finotero.domain.service;

import com.finotero.domain.dto.customer.CustomerRequest;
import com.finotero.domain.dto.customer.CustomerResponse;

import java.util.List;
import java.util.UUID;

public interface CustomerService {
    List<CustomerResponse> getAllCustomers(UUID orgId);

    CustomerResponse getCustomerById(UUID id, UUID orgId);

    CustomerResponse createCustomer(CustomerRequest request, UUID orgId, UUID userId);

    CustomerResponse updateCustomer(UUID id, CustomerRequest request, UUID orgId, UUID userId);

    void softDeleteCustomer(UUID id, UUID orgId, UUID userId);
}