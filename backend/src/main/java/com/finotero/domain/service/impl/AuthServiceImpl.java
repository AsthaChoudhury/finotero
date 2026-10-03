package com.finotero.domain.service.impl;

import com.finotero.domain.dto.auth.AuthResponse;
import com.finotero.domain.dto.auth.ChangePasswordRequest;
import com.finotero.domain.dto.auth.LoginRequest;
import com.finotero.domain.dto.auth.RefreshTokenRequest;
import com.finotero.domain.dto.auth.UserProfileResponse;
import com.finotero.domain.entity.User;
import com.finotero.domain.entity.UserSession;
import com.finotero.domain.exception.BadRequestException;
import com.finotero.domain.exception.InvalidTokenException;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.repository.UserSessionRepository;
import com.finotero.domain.security.JwtUtils;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class AuthServiceImpl implements AuthService {

        private final AuthenticationManager authenticationManager;
        private final JwtUtils jwtUtils;
        private final UserRepository userRepository;
        private final UserSessionRepository userSessionRepository;
        private final PasswordEncoder passwordEncoder;
        private final LoginAttemptService loginAttempts;

        @Value("${app.jwt.refresh-expiration-ms}")
        private long refreshExpirationMs;

        public AuthServiceImpl(AuthenticationManager authenticationManager,
                        JwtUtils jwtUtils,
                        UserRepository userRepository,
                        UserSessionRepository userSessionRepository,
                        PasswordEncoder passwordEncoder,
                        LoginAttemptService loginAttempts) {
                this.authenticationManager = authenticationManager;
                this.jwtUtils = jwtUtils;
                this.userRepository = userRepository;
                this.userSessionRepository = userSessionRepository;
                this.passwordEncoder = passwordEncoder;
                this.loginAttempts = loginAttempts;
        }

        // A wrong password still commits: that's what records the failure
        // (LoginAttemptService.recordFailure) in this same transaction.
        @Override
        @Transactional(noRollbackFor = BadCredentialsException.class)
        public AuthResponse login(LoginRequest loginRequest, HttpServletRequest request) {
                loginAttempts.checkNotLocked(loginRequest.getEmail());
                Authentication authentication;
                try {
                        authentication = authenticationManager.authenticate(
                                        new UsernamePasswordAuthenticationToken(
                                                        loginRequest.getEmail(),
                                                        loginRequest.getPassword()));
                } catch (BadCredentialsException e) {
                        loginAttempts.recordFailure(loginRequest.getEmail());
                        throw e;
                }

                SecurityContextHolder.getContext().setAuthentication(authentication);
                UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

                User user = userRepository.findById(userPrincipal.getId())
                                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userPrincipal.getId()));

                user.setLastSeenAt(OffsetDateTime.now());
                user.setFailedLogins(0);
                user.setLockedUntil(null);
                userRepository.save(user);

                return issueTokens(user, request);
        }

        @Override
        @Transactional(readOnly = true)
        public UserProfileResponse getCurrentUserProfile(UserPrincipal currentUser) {
                User user = userRepository.findById(currentUser.getId())
                                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

                UUID orgId = user.getOrganization() != null ? user.getOrganization().getId() : null;
                LocalDateTime lastLogin = user.getLastSeenAt() != null ? user.getLastSeenAt().toLocalDateTime() : null;
                LocalDateTime createdAt = user.getCreatedAt() != null ? user.getCreatedAt().toLocalDateTime() : null;

                return new UserProfileResponse(
                                user.getId(),
                                orgId,
                                user.getName(),
                                user.getEmail(),
                                null,
                                user.getRole(),
                                user.getIsActive(),
                                lastLogin,
                                createdAt);
        }

        @Override
        @Transactional
        public AuthResponse refresh(RefreshTokenRequest request) {
                String hash = jwtUtils.hashToken(request.refreshToken());
                UserSession session = userSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash)
                                .orElseThrow(() -> new InvalidTokenException("Refresh token is invalid or has been revoked"));

                if (session.getExpiresAt().isBefore(OffsetDateTime.now())) {
                        throw new InvalidTokenException("Refresh token has expired — please sign in again");
                }

                User user = session.getUser();
                if (!user.getIsActive()) {
                        throw new InvalidTokenException("This account is no longer active");
                }

                // Rotate: the old refresh token is single-use from here on. A
                // conditional UPDATE, so of two refreshes racing with the same
                // token exactly one wins.
                if (userSessionRepository.revokeIfLive(session.getId(), OffsetDateTime.now()) == 0) {
                        throw new InvalidTokenException("Refresh token is invalid or has been revoked");
                }

                return issueTokens(user, null);
        }

        @Override
        @Transactional
        public void logout(RefreshTokenRequest request) {
                String hash = jwtUtils.hashToken(request.refreshToken());
                userSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash)
                                .ifPresent(session -> {
                                        session.setRevokedAt(OffsetDateTime.now());
                                        userSessionRepository.save(session);
                                });
        }

        @Override
        @Transactional
        public void changePassword(UserPrincipal currentUser, ChangePasswordRequest request) {
                User user = userRepository.findById(currentUser.getId())
                                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

                // A 400, not BadCredentialsException's 401: the session is fine,
                // and the client treats a 401 as an expired session.
                if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
                        throw new BadRequestException("Current password is incorrect");
                }

                user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
                user.setMustChangePassword(false);
                userRepository.save(user);

                // A password change ends every other session on this account;
                // the one making the change stays signed in.
                UUID keep = currentUser.getSessionId();
                userSessionRepository.findAllByUserIdAndRevokedAtIsNull(user.getId()).stream()
                                .filter(session -> !session.getId().equals(keep))
                                .forEach(session -> session.setRevokedAt(OffsetDateTime.now()));
        }

        // A new sign-in session (refresh token) and an access token tied to it.
        private AuthResponse issueTokens(User user, HttpServletRequest request) {
                String rawRefreshToken = jwtUtils.generateRefreshToken();

                UserSession session = new UserSession();
                session.setUser(user);
                session.setRefreshTokenHash(jwtUtils.hashToken(rawRefreshToken));
                session.setExpiresAt(OffsetDateTime.now().plus(Duration.ofMillis(refreshExpirationMs)));
                if (request != null) {
                        session.setIpAddress(request.getRemoteAddr());
                        session.setUserAgent(request.getHeader("User-Agent"));
                }
                session = userSessionRepository.save(session);

                String jwt = jwtUtils.generateJwtToken(UserPrincipal.create(user), session.getId());
                return buildAuthResponse(user, jwt, rawRefreshToken);
        }

        private AuthResponse buildAuthResponse(User user, String jwt, String rawRefreshToken) {
                UUID orgId = user.getOrganization() != null ? user.getOrganization().getId() : null;

                AuthResponse authResponse = new AuthResponse();
                authResponse.setToken(jwt);
                authResponse.setRefreshToken(rawRefreshToken);
                authResponse.setUserId(user.getId());
                authResponse.setFullName(user.getName());
                authResponse.setEmail(user.getEmail());
                authResponse.setRole(user.getRole().name());
                authResponse.setOrganizationId(orgId);
                authResponse.setMustChangePassword(Boolean.TRUE.equals(user.getMustChangePassword()));
                return authResponse;
        }
}
