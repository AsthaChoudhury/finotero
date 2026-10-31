package com.finotero.domain.service.impl;

import com.finotero.domain.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.LockedException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LoginAttemptServiceTest {

    private static final class MovableClock extends Clock {
        Instant now = Instant.parse("2026-10-16T10:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MovableClock clock = new MovableClock();
    private UserRepository users;
    private LoginAttemptService attempts;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        when(users.findByEmail(anyString())).thenReturn(Optional.empty());
        when(users.recordFailedLogin(anyString(), anyInt(), any())).thenReturn(0);
        attempts = new LoginAttemptService(users, clock, 20);
    }

    @Test
    void oneAddressIsStoppedAfterTwentyWrongPasswordsAcrossAccounts() {
        for (int i = 0; i < 20; i++) {
            attempts.recordFailure("person" + i + "@x.com", "203.0.113.7");
        }
        assertThatThrownBy(() -> attempts.checkNotLocked("someone-new@x.com", "203.0.113.7"))
                .isInstanceOf(LockedException.class).hasMessageContaining("from this network");
        assertThatCode(() -> attempts.checkNotLocked("someone-new@x.com", "198.51.100.2")).doesNotThrowAnyException();

        clock.now = clock.now.plus(Duration.ofMinutes(16));
        assertThatCode(() -> attempts.checkNotLocked("someone-new@x.com", "203.0.113.7")).doesNotThrowAnyException();
    }

    @Test
    void anEmailWithNoAccountLocksLikeARealOne() {
        for (int i = 0; i < 4; i++) {
            attempts.recordFailure("Nobody@X.com", "198.51.100." + i);
        }
        assertThatCode(() -> attempts.checkNotLocked("nobody@x.com", "198.51.100.9")).doesNotThrowAnyException();

        attempts.recordFailure("nobody@x.com", "198.51.100.5");
        assertThatThrownBy(() -> attempts.checkNotLocked("nobody@x.com", "198.51.100.9"))
                .isInstanceOf(LockedException.class)
                .hasMessage("Too many wrong passwords. Try again in 15 minutes, or ask your admin to reset your password.");
    }
}
