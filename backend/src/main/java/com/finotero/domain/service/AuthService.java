package com.finotero.domain.service;

import com.finotero.domain.dto.auth.AuthResponse;
import com.finotero.domain.dto.auth.ChangePasswordRequest;
import com.finotero.domain.dto.auth.LoginRequest;
import com.finotero.domain.dto.auth.RefreshTokenRequest;
import com.finotero.domain.dto.auth.UserProfileResponse;
import com.finotero.domain.security.UserPrincipal;

import jakarta.servlet.http.HttpServletRequest;

public interface AuthService {
    AuthResponse login(LoginRequest loginRequest, HttpServletRequest request);

    UserProfileResponse getCurrentUserProfile(UserPrincipal currentUser);

    // Validates the refresh token, rotates it (old session revoked, new one
    // issued), and returns a fresh access token alongside it.
    AuthResponse refresh(RefreshTokenRequest request);

    // Revokes the session backing this refresh token. Silently no-ops on an
    // unknown/already-revoked token rather than reporting which is true.
    void logout(RefreshTokenRequest request);

    // Verifies currentPassword, sets the new one, clears mustChangePassword,
    // and revokes every other session for this user.
    void changePassword(UserPrincipal currentUser, ChangePasswordRequest request);
}
