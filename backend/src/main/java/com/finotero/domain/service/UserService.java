package com.finotero.domain.service;

import com.finotero.domain.dto.user.CreateUserRequest;
import com.finotero.domain.dto.user.ResetPasswordRequest;
import com.finotero.domain.dto.user.UpdateUserRequest;
import com.finotero.domain.dto.user.UserResponse;

import java.util.List;
import java.util.UUID;

// Admin user management. Everything is scoped to the caller's organization.
// There is no delete: deals, leads and history reference users, so a user
// who leaves is deactivated instead.
public interface UserService {

    // Excludes soft-deleted users.
    List<UserResponse> getAllUsers(UUID orgId);

    UserResponse getUserById(UUID id, UUID orgId);

    UserResponse createUser(CreateUserRequest request, UUID orgId, UUID currentUserId);

    UserResponse updateUser(UUID id, UpdateUserRequest request, UUID orgId, UUID currentUserId);

    // Sets a new temporary password, forces a change at next sign-in and
    // signs the user out everywhere.
    void resetPassword(UUID id, ResetPasswordRequest request, UUID orgId, UUID currentUserId);
}
