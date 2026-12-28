package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.dto.companynote.CompanyNoteRequest;
import com.finotero.domain.dto.companynote.CompanyNoteResponse;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.CompanyNoteService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies/{companyId}/notes")
public class CompanyNoteController {

    private final CompanyNoteService companyNoteService;

    public CompanyNoteController(CompanyNoteService companyNoteService) {
        this.companyNoteService = companyNoteService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CompanyNoteResponse>>> getNotes(
            @PathVariable UUID companyId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyNoteService.getNotes(companyId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)),
                "Notes retrieved successfully"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<List<CompanyNoteResponse>>> addNote(
            @PathVariable UUID companyId,
            @Valid @RequestBody CompanyNoteRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(companyNoteService.addNote(companyId,
                request, currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Note added"));
    }

    @PutMapping("/{noteId}/pin")
    public ResponseEntity<ApiResponse<List<CompanyNoteResponse>>> pin(
            @PathVariable UUID companyId,
            @PathVariable UUID noteId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyNoteService.setPinned(companyId, noteId, true,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Note pinned"));
    }

    @DeleteMapping("/{noteId}/pin")
    public ResponseEntity<ApiResponse<List<CompanyNoteResponse>>> unpin(
            @PathVariable UUID companyId,
            @PathVariable UUID noteId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyNoteService.setPinned(companyId, noteId, false,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Note unpinned"));
    }

    @DeleteMapping("/{noteId}")
    public ResponseEntity<ApiResponse<List<CompanyNoteResponse>>> deleteNote(
            @PathVariable UUID companyId,
            @PathVariable UUID noteId,
            @AuthenticationPrincipal UserPrincipal currentUser) {
        return ResponseEntity.ok(ApiResponse.success(companyNoteService.deleteNote(companyId, noteId,
                currentUser.getOrganizationId(), currentUser.getId(), isAdmin(currentUser)), "Note deleted"));
    }

    private static boolean isAdmin(UserPrincipal user) {
        return user.getRole() == UserRole.ADMIN;
    }
}
