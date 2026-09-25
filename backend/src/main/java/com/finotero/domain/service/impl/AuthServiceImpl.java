package com.finotero.domain.service.impl;

import com.finotero.domain.dto.auth.AuthResponse;
import com.finotero.domain.dto.auth.LoginRequest;
import com.finotero.domain.dto.auth.UserProfileResponse;
import com.finotero.domain.entity.User;
import com.finotero.domain.entity.UserSession;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.repository.UserSessionRepository;
import com.finotero.domain.security.JwtUtils;
import com.finotero.domain.security.UserPrincipal;
import com.finotero.domain.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class AuthServiceImpl implements AuthService {

        private final AuthenticationManager authenticationManager;
        private final JwtUtils jwtUtils;
        private final UserRepository userRepository;
        private final UserSessionRepository userSessionRepository;

        public AuthServiceImpl(AuthenticationManager authenticationManager,
                        JwtUtils jwtUtils,
                        UserRepository userRepository,
                        UserSessionRepository userSessionRepository) {
                this.authenticationManager = authenticationManager;
                this.jwtUtils = jwtUtils;
                this.userRepository = userRepository;
                this.userSessionRepository = userSessionRepository;
        }

        @Override
        @Transactional
        public AuthResponse login(LoginRequest loginRequest, HttpServletRequest request) {
                Authentication authentication = authenticationManager.authenticate(
                                new UsernamePasswordAuthenticationToken(
                                                loginRequest.getEmail(),
                                                loginRequest.getPassword()));

                SecurityContextHolder.getContext().setAuthentication(authentication);
                String jwt = jwtUtils.generateJwtToken(authentication);

                UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

                User user = userRepository.findById(userPrincipal.getId())
                                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userPrincipal.getId()));

                user.setLastSeenAt(OffsetDateTime.now());
                userRepository.save(user);

                // Record User Session in DB (Single Save, standard access token tracking)
                UserSession session = new UserSession();
                session.setUser(user);
                session.setRefreshTokenHash("RAW_JWT_" + UUID.randomUUID()); // Placeholder for future dedicated refresh
                                                                             // token
                session.setIpAddress(request.getRemoteAddr());
                session.setUserAgent(request.getHeader("User-Agent"));
                session.setExpiresAt(OffsetDateTime.now().plusDays(1));

                userSessionRepository.save(session);

                UUID orgId = user.getOrganization() != null ? user.getOrganization().getId() : null;

                AuthResponse authResponse = new AuthResponse();
                authResponse.setToken(jwt);
                authResponse.setUserId(user.getId());
                authResponse.setFullName(user.getName());
                authResponse.setEmail(user.getEmail());
                authResponse.setRole(user.getRole().name());
                authResponse.setOrganizationId(orgId);

                return authResponse;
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
}