package com.finotero.domain.service;

import com.finotero.domain.dto.companynote.CompanyNoteRequest;
import com.finotero.domain.dto.companynote.CompanyNoteResponse;

import java.util.List;
import java.util.UUID;

/** Every change returns the customer's updated list. */
public interface CompanyNoteService {

    List<CompanyNoteResponse> getNotes(UUID companyId, UUID orgId, UUID userId, boolean isAdmin);

    List<CompanyNoteResponse> addNote(UUID companyId, CompanyNoteRequest request, UUID orgId, UUID userId,
            boolean isAdmin);

    List<CompanyNoteResponse> setPinned(UUID companyId, UUID noteId, boolean pinned, UUID orgId, UUID userId,
            boolean isAdmin);

    List<CompanyNoteResponse> deleteNote(UUID companyId, UUID noteId, UUID orgId, UUID userId, boolean isAdmin);
}
