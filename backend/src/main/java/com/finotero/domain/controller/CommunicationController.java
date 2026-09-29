package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.communication.CommunicationRequest;
import com.finotero.domain.dto.communication.CommunicationResponse;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CommunicationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// The log of messages drafted in the app and opened in WhatsApp / mail.
@RestController
@RequestMapping("/api/v1/communications")
public class CommunicationController {

    private final CommunicationService communicationService;

    public CommunicationController(CommunicationService communicationService) {
        this.communicationService = communicationService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CommunicationResponse>> log(
            @Valid @RequestBody CommunicationRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        CommunicationResponse c = communicationService.log(request, currentUser.getOrganizationId(),
                currentUser.getId(), currentUser.getRole() == UserRole.ADMIN);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(c, "Message logged"));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CommunicationResponse>>> forCompany(
            @RequestParam UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(communicationService.forCompany(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), currentUser.getRole() == UserRole.ADMIN),
                "Messages retrieved"));
    }
}
