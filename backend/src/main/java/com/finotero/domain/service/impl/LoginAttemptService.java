package com.finotero.domain.service.impl;

import com.finotero.domain.repository.UserRepository;
import org.springframework.security.authentication.LockedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;

// Stops password guessing on an account: after MAX_FAILURES wrong passwords
// in a row it is locked for LOCK_FOR. While locked the password isn't even
// checked, so a guess can't be confirmed. Each further failure once the lock
// ends locks it again straight away, until a correct sign-in (or an admin
// password reset) clears the count.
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

    // Its own transaction: the sign-in that called this is about to fail and
    // roll back, and the count must survive that.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(String email) {
        userRepository.findByEmail(email).ifPresent(u -> {
            u.setFailedLogins(u.getFailedLogins() + 1);
            if (u.getFailedLogins() >= MAX_FAILURES) {
                u.setLockedUntil(OffsetDateTime.now(clock).plus(LOCK_FOR));
            }
            userRepository.save(u);
        });
    }
}
