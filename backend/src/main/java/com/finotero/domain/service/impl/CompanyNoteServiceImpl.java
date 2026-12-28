package com.finotero.domain.service.impl;

import com.finotero.domain.dto.companynote.CompanyNoteRequest;
import com.finotero.domain.dto.companynote.CompanyNoteResponse;
import com.finotero.domain.entity.CompanyNote;
import com.finotero.domain.entity.User;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.CompanyNoteRepository;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.service.CompanyNoteService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class CompanyNoteServiceImpl implements CompanyNoteService {

    private static final int MAX_PINNED = 2;

    private final CompanyNoteRepository noteRepository;
    private final CompanyAccess access;
    private final UserRepository userRepository;

    public CompanyNoteServiceImpl(CompanyNoteRepository noteRepository, CompanyAccess access,
            UserRepository userRepository) {
        this.noteRepository = noteRepository;
        this.access = access;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyNoteResponse> getNotes(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.requireVisible(companyId, orgId, userId, isAdmin);
        return list(companyId, orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public List<CompanyNoteResponse> addNote(UUID companyId, CompanyNoteRequest request, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        String text = request.text().strip();
        if (text.isEmpty()) {
            throw new BadRequestException("Write something in the note first");
        }
        User author = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        CompanyNote note = new CompanyNote(orgId, companyId, text, author);
        if (request.pinned()) {
            pin(note, companyId, orgId);
        }
        noteRepository.save(note);
        return list(companyId, orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public List<CompanyNoteResponse> setPinned(UUID companyId, UUID noteId, boolean pinned, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        CompanyNote note = find(noteId, companyId, orgId);
        if (!pinned) {
            note.setPinnedAt(null);
        } else if (note.getPinnedAt() == null) {
            pin(note, companyId, orgId);
        }
        return list(companyId, orgId, userId, isAdmin);
    }

    @Override
    @Transactional
    public List<CompanyNoteResponse> deleteNote(UUID companyId, UUID noteId, UUID orgId, UUID userId,
            boolean isAdmin) {
        startChange(companyId, orgId, userId, isAdmin);
        CompanyNote note = find(noteId, companyId, orgId);
        if (!isAdmin && !note.getCreatedBy().getId().equals(userId)) {
            throw new AccessDeniedException("Only the person who wrote this note or an admin can delete it");
        }
        note.setDeletedAt(OffsetDateTime.now());
        return list(companyId, orgId, userId, isAdmin);
    }

    private void startChange(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        access.startChange(companyId, orgId, userId, isAdmin, "notes");
    }

    /** Pins the note, unpinning whichever was pinned longest ago if there are already two. */
    private void pin(CompanyNote note, UUID companyId, UUID orgId) {
        List<CompanyNote> pinned = noteRepository.findActive(companyId, orgId).stream()
                .filter(n -> n.getPinnedAt() != null)
                .sorted(Comparator.comparing(CompanyNote::getPinnedAt))
                .toList();
        pinned.stream().limit(Math.max(0, pinned.size() - MAX_PINNED + 1)).forEach(n -> n.setPinnedAt(null));
        note.setPinnedAt(OffsetDateTime.now());
    }

    private CompanyNote find(UUID noteId, UUID companyId, UUID orgId) {
        return noteRepository.findActive(companyId, orgId).stream()
                .filter(n -> n.getId().equals(noteId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Note", "id", noteId));
    }

    private List<CompanyNoteResponse> list(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        boolean canEdit = access.canEdit(companyId, orgId, userId, isAdmin);
        return noteRepository.findActive(companyId, orgId).stream()
                .map(n -> new CompanyNoteResponse(n.getId(), n.getBody(), n.getPinnedAt() != null,
                        n.getCreatedBy().getName(), n.getCreatedAt(),
                        isAdmin || (canEdit && n.getCreatedBy().getId().equals(userId))))
                .toList();
    }
}
