package com.finotero.domain.service.impl;

import com.finotero.domain.dto.customer.CustomerRequest;
import com.finotero.domain.dto.customer.CustomerResponse;
import com.finotero.domain.entity.Customer;
import com.finotero.domain.entity.Lender;
import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.Product;
import com.finotero.domain.entity.User;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CustomerRepository;
import com.finotero.domain.repository.LenderRepository;
import com.finotero.domain.repository.OrganizationRepository;
import com.finotero.domain.repository.ProductRepository;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.service.CustomerService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CustomerServiceImpl implements CustomerService {

    private final CustomerRepository customerRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final LenderRepository lenderRepository;
    private final ProductRepository productRepository;

    public CustomerServiceImpl(CustomerRepository customerRepository,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            LenderRepository lenderRepository,
            ProductRepository productRepository) {
        this.customerRepository = customerRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.lenderRepository = lenderRepository;
        this.productRepository = productRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CustomerResponse> getAllCustomers(UUID orgId) {
        return customerRepository.findAllByOrganizationId(orgId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CustomerResponse getCustomerById(UUID id, UUID orgId) {
        Customer customer = customerRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer", "id", id));
        return mapToResponse(customer);
    }

    @Override
    @Transactional
    public CustomerResponse createCustomer(CustomerRequest request, UUID orgId, UUID userId) {
        Organization organization = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", orgId));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Customer customer = new Customer();
        customer.setOrganization(organization);
        customer.setCreatedBy(currentUser);
        customer.setUpdatedBy(currentUser);

        mapRequestToEntity(request, customer, currentUser, orgId);

        Customer savedCustomer = customerRepository.save(customer);
        return mapToResponse(savedCustomer);
    }

    @Override
    @Transactional
    public CustomerResponse updateCustomer(UUID id, CustomerRequest request, UUID orgId, UUID userId) {
        Customer customer = customerRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer", "id", id));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        mapRequestToEntity(request, customer, currentUser, orgId);
        customer.setUpdatedBy(currentUser);

        Customer updatedCustomer = customerRepository.save(customer);
        return mapToResponse(updatedCustomer);
    }

    @Override
    @Transactional
    public void softDeleteCustomer(UUID id, UUID orgId, UUID userId) {
        Customer customer = customerRepository.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer", "id", id));
        User currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        customer.setDeletedAt(OffsetDateTime.now());
        customer.setUpdatedBy(currentUser);
        customerRepository.save(customer);
    }

    private void mapRequestToEntity(CustomerRequest request, Customer customer, User currentUser, UUID orgId) {
        customer.setName(request.name());
        customer.setEntityType(request.entityType());
        customer.setAmountRequested(request.amountRequested());
        customer.setReferrer(request.referrer());
        customer.setContactEmail(request.contactEmail());
        customer.setContactPhone(request.contactPhone());
        customer.setRenewalDate(request.renewalDate());
        customer.setRemarks(request.remarks());
        customer.setMandateDate(request.mandateDate());
        customer.setStatus(request.status());

        // Resolve optional Existing Lender
        if (request.existingLenderId() != null) {
            Lender lender = lenderRepository.findById(request.existingLenderId())
                    .orElseThrow(() -> new ResourceNotFoundException("Lender", "id", request.existingLenderId()));
            customer.setExistingLender(lender);
        } else {
            customer.setExistingLender(null);
        }

        // Resolve optional Product
        if (request.productId() != null) {
            Product product = productRepository.findById(request.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product", "id", request.productId()));
            customer.setProduct(product);
        } else {
            customer.setProduct(null);
        }

        // Resolve optional Assignment
        if (request.assignedToId() != null) {
            if (customer.getAssignedTo() == null || !customer.getAssignedTo().getId().equals(request.assignedToId())) {
                User assignedTo = userRepository.findByIdAndOrganizationId(request.assignedToId(), orgId)
                        .orElseThrow(() -> new ResourceNotFoundException("User", "id", request.assignedToId()));
                customer.setAssignedTo(assignedTo);
                customer.setAssignedBy(currentUser);
                customer.setAssignedAt(OffsetDateTime.now());
            }
        } else {
            customer.setAssignedTo(null);
            customer.setAssignedBy(null);
            customer.setAssignedAt(null);
        }
    }

    private CustomerResponse mapToResponse(Customer customer) {
        return new CustomerResponse(
                customer.getId(),
                customer.getOrganization().getId(),
                customer.getName(),
                customer.getEntityType(),
                customer.getExistingLender() != null ? customer.getExistingLender().getId() : null,
                customer.getAmountRequested(),
                customer.getProduct() != null ? customer.getProduct().getId() : null,
                customer.getReferrer(),
                customer.getContactEmail(),
                customer.getContactPhone(),
                customer.getRenewalDate(),
                customer.getRemarks(),
                customer.getDriveFolderId(),
                customer.getDriveFolderUrl(),
                customer.getAssignedTo() != null ? customer.getAssignedTo().getId() : null,
                customer.getAssignedAt(),
                customer.getAssignedBy() != null ? customer.getAssignedBy().getId() : null,
                customer.getMandateDate(),
                customer.getStatus(),
                customer.getVersion(),
                customer.getCreatedAt(),
                customer.getUpdatedAt());
    }
}