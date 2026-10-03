package com.finotero.domain.qa;

import com.finotero.domain.dto.application.CreateApplicationRequestDto;
import com.finotero.domain.dto.auth.LoginRequest;
import com.finotero.domain.dto.auth.RefreshTokenRequest;
import com.finotero.domain.dto.document.CompanyDocumentRequest;
import com.finotero.domain.dto.document.DocChecklistItemRequest;
import com.finotero.domain.dto.lender.LenderRequest;
import com.finotero.domain.exception.ConflictException;
import com.finotero.domain.service.AuthService;
import com.finotero.domain.service.CompanyDocumentService;
import com.finotero.domain.service.DocChecklistItemService;
import com.finotero.domain.service.ImportService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;

// P1: what happens when the same thing is done twice at the same moment —
// a double-clicked button, two tabs, two agents. These need real commits
// from real threads, so this class is NOT @Transactional: it builds its own
// organisation and deletes all of it afterwards (purge).
//
// Each race is started from a latch so the calls overlap; a race that
// happens not to overlap on a given run just behaves like two sequential
// calls, which every assertion here also accepts. So a pass means "not
// reproduced this run", a failure is a real reproduction.
@SpringBootTest
@AutoConfigureMockMvc
class ConcurrencyQaTest extends QaTestBase {

    private static final int ROUNDS = 5;

    @Autowired private JdbcTemplate jdbc;
    @Autowired private AuthService authService;
    @Autowired private ImportService importService;
    @Autowired private DocChecklistItemService checklistService;
    @Autowired private CompanyDocumentService companyDocumentService;

    private Tenant t;

    @BeforeEach
    void seed() {
        t = tenant("Race");
    }

    @AfterEach
    void purge() {
        Purge.organisation(jdbc, t.orgId());
    }

    // Runs `task` on n threads released together; returns each result or the exception it threw.
    private static List<Object> race(int n, Callable<?> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(n);
        CountDownLatch ready = new CountDownLatch(n);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Object>> futures = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                try {
                    return task.call();
                } catch (Exception e) {
                    return e;
                }
            }));
        }
        ready.await();
        go.countDown();
        List<Object> out = new ArrayList<>();
        for (Future<Object> f : futures) {
            out.add(f.get(60, TimeUnit.SECONDS));
        }
        pool.shutdown();
        return out;
    }

    private static long successes(List<Object> outcomes) {
        return outcomes.stream().filter(o -> !(o instanceof Exception)).count();
    }

    private static List<String> failures(List<Object> outcomes) {
        return outcomes.stream().filter(o -> o instanceof Exception)
                .map(o -> o.getClass().getSimpleName() + ": " + ((Exception) o).getMessage()).toList();
    }

    // BUG-05: the batch status is checked, then rows are written, with no lock
    // or version on the batch — a double-clicked "Commit" imports twice.
    @Test
    void anImportCommittedTwiceAtOnce_importsOnce() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            String name = "Race Foods " + UUID.randomUUID();
            UUID batchId = importService.preview(t.orgId(), t.admin.getId(), "book.xlsx",
                    new ByteArrayInputStream(QaWorkbooks.techDump(name))).id();

            List<Object> outcomes = race(2, () -> importService.commit(batchId, t.orgId(), t.admin.getId()));

            Integer companies = jdbc.queryForObject(
                    "SELECT count(*) FROM companies WHERE organization_id = ? AND name = ?", Integer.class,
                    t.orgId(), name);
            assertThat(companies).as("round %d: companies named %s; outcomes %s", round, name, failures(outcomes))
                    .isEqualTo(1);
            assertThat(successes(outcomes)).as("round %d", round).isEqualTo(1);
        }
    }

    // BUG-06 (server side): a refresh token is meant to be single-use, but
    // two refreshes with the same token at the same moment can both succeed —
    // a replayed (stolen) token isn't reliably detected.
    @Test
    void aRefreshTokenUsedTwiceAtOnce_worksOnlyOnce() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            LoginRequest req = new LoginRequest();
            req.setEmail(t.agent.getEmail());
            req.setPassword("agent-password");
            String rt = authService.login(req, new MockHttpServletRequest()).getRefreshToken();

            List<Object> outcomes = race(2, () -> authService.refresh(new RefreshTokenRequest(rt)));
            assertThat(successes(outcomes)).as("round %d: %s", round, failures(outcomes)).isEqualTo(1);
        }
    }

    // BUG-10: two agents grabbing the same unclaimed deal. The loser should
    // be told "Already claimed by …" (409), not get an optimistic-lock 500.
    @Test
    void twoAgentsClaimingOneDeal_oneWins_andTheOtherIsToldWhy() throws Exception {
        var other = user(t.org, com.finotero.domain.enums.UserRole.AGENT, "Rival", "rival-password");
        for (int round = 0; round < ROUNDS; round++) {
            UUID dealId = dealService.createDeal(dealRequest(t.companyId, null), t.orgId(), t.admin.getId(), true)
                    .id();
            List<UUID> claimants = List.of(t.agent.getId(), other.getId());
            var next = new java.util.concurrent.atomic.AtomicInteger();
            List<Object> outcomes = race(2, () -> dealService.claimDeal(dealId, t.orgId(),
                    claimants.get(next.getAndIncrement()), false));

            assertThat(successes(outcomes)).as("round %d", round).isEqualTo(1);
            assertThat(outcomes).as("round %d: %s", round, failures(outcomes))
                    .filteredOn(o -> o instanceof Exception).allMatch(o -> o instanceof ConflictException);
        }
    }

    // A double-clicked "log with lender": one file, and the second click is
    // refused with the service's own message (400), not a constraint 500.
    @Test
    void theSameFileLoggedTwiceAtOnce_createsOne_andRefusesTheOtherCleanly() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            UUID lenderId = lenderService.createLender(
                    new LenderRequest("Race Bank " + round, null, null, null, null, null, null, null, null, null, null),
                    t.orgId(), t.admin.getId()).id();
            CreateApplicationRequestDto dto = new CreateApplicationRequestDto(t.dealId, lenderId, t.productId,
                    BigDecimal.ONE, null, null, null);

            List<Object> outcomes = race(2, () -> applicationService.createApplication(dto, t.orgId(),
                    t.admin.getId(), true));

            Integer files = jdbc.queryForObject("SELECT count(*) FROM applications WHERE lender_id = ?",
                    Integer.class, lenderId);
            assertThat(files).isEqualTo(1);
            assertThat(outcomes).as("round %d: %s", round, failures(outcomes))
                    .filteredOn(o -> o instanceof Exception).allMatch(o -> o instanceof IllegalArgumentException);
        }
    }

    // Ticking a document twice quickly (or two people at once) on a row that
    // doesn't exist yet: an upsert should end with one row and no error.
    @Test
    void theFirstWriteOfADocumentTwiceAtOnce_isStillAnUpsert() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            UUID itemId = checklistService.createChecklistItem(new DocChecklistItemRequest(
                    "PRIVATE_LIMITED_COMPANY", "KYC", "PAN " + round, round, true, true, "CUSTOMER", "pre"),
                    t.orgId(), t.admin.getId()).id();

            List<Object> outcomes = race(2, () -> companyDocumentService.upsertDocument(t.companyId, itemId,
                    new CompanyDocumentRequest("RECEIVED", null, null, null), t.orgId(), t.admin.getId()));

            assertThat(failures(outcomes)).as("round %d", round).isEmpty();
        }
    }

    private List<Object> wrongPasswords(int attempts) throws Exception {
        return race(attempts, () -> {
            LoginRequest req = new LoginRequest();
            req.setEmail(t.agent.getEmail());
            req.setPassword("wrong");
            return authService.login(req, new MockHttpServletRequest());
        });
    }

    // BUG-16: a failed sign-in holds one pooled connection (login's
    // transaction) while recordFailure opens a second (REQUIRES_NEW). With
    // Hikari's default pool of 10, ten wrong passwords at once each hold one
    // and wait for another: the pool deadlocks for connectionTimeout (30 s)
    // and every other request in the app waits with them.
    @Test
    void tenWrongPasswordsAtOnce_areAllAnswered_andDoNotStallThePool() throws Exception {
        long start = System.nanoTime();
        List<Object> outcomes = wrongPasswords(10);
        long seconds = TimeUnit.NANOSECONDS.toSeconds(System.nanoTime() - start);
        assertThat(outcomes).as("after %ds: %s", seconds, failures(outcomes))
                .allMatch(o -> o instanceof BadCredentialsException || o instanceof LockedException);
        assertThat(seconds).isLessThan(10);
    }

    // Parallel password guesses: every wrong one that was actually checked
    // must count. Fewer threads than pool connections, so this measures lost
    // updates on failed_logins only.
    @Test
    void parallelWrongPasswords_allCountTowardsTheLockout() throws Exception {
        List<Object> outcomes = wrongPasswords(4);
        assertThat(outcomes).allMatch(o -> o instanceof BadCredentialsException || o instanceof LockedException);
        long checked = outcomes.stream().filter(o -> o instanceof BadCredentialsException).count();
        Integer counted = jdbc.queryForObject("SELECT failed_logins FROM users WHERE id = ?", Integer.class,
                t.agent.getId());
        assertThat(counted).as("%d passwords were actually checked", checked).isEqualTo((int) checked);
    }
}
