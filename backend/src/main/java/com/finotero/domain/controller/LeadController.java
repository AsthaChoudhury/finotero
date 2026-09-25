package com.finotero.domain.controller;

import com.finotero.domain.dto.ApiResponse;
import com.finotero.domain.entity.Lead;
import com.finotero.domain.service.LeadService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/leads")
public class LeadController {

    private final LeadService leadService;

    public LeadController(LeadService leadService) {
        this.leadService = leadService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<Lead>>> getAllLeads() {
        return ResponseEntity.ok(ApiResponse.success(leadService.getAllLeads(), "Fetched all leads"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<Lead>> getLeadById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(leadService.getLeadById(id), "Fetched lead"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Lead>> createLead(@RequestBody Lead lead) {
        Lead created = leadService.createLead(lead);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Lead created successfully"));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Lead>> updateLead(@PathVariable UUID id, @RequestBody Lead lead) {
        return ResponseEntity.ok(ApiResponse.success(leadService.updateLead(id, lead), "Lead updated successfully"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteLead(@PathVariable UUID id) {
        leadService.deleteLead(id);
        return ResponseEntity.ok(ApiResponse.success(null, "Lead deleted successfully"));
    }
}