package com.finotero.domain.service.impl;

import com.finotero.domain.repository.UserRepository;
import org.springframework.security.authentication.LockedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;

@Service
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final Duration LOCK_FOR = Duration.ofMinutes(15);

    private final UserRepository userRepository;
    private final Clock clock;

    public LoginAttemptService(UserRepository userRepository, Clock clock) {
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public void checkNotLocked(String email) {
        userRepository.findByEmail(email).ifPresent(u -> {
            OffsetDateTime now = OffsetDateTime.now(clock);
            if (u.isLocked(now)) {
                long mins = Math.max(1, (Duration.between(now, u.getLockedUntil()).toSeconds() + 59) / 60);
                throw new LockedException("Too many wrong passwords. Try again in " + mins + " minute"
                        + (mins == 1 ? "" : "s") + ", or ask your admin to reset your password.");
            }
        });
    }

    // Joins the caller's transaction, which commits despite the failed
    // sign-in (AuthServiceImpl.login: noRollbackFor). A REQUIRES_NEW here
    // made each failed sign-in hold two pooled connections at once, so enough
    // parallel wrong passwords deadlocked the pool. One UPDATE, so parallel
    // failures all count.
    @Transactional
    public void recordFailure(String email) {
        userRepository.recordFailedLogin(email, MAX_FAILURES, OffsetDateTime.now(clock).plus(LOCK_FOR));
    }
}
