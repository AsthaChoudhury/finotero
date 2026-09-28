package com.finotero.domain.config;

import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.repository.OrganizationRepository;
import com.finotero.domain.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("!prod") // Runs in dev/default environments, skipped in production
@Order(1) // before DefaultDocChecklistSeeder, so a fresh org gets its checklist
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(OrganizationRepository organizationRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        String adminEmail = "admin@finotero.com";

        if (userRepository.findByEmail(adminEmail).isPresent()) {
            log.info("Admin user already exists. Skipping bootstrap seeding.");
            return;
        }

        log.info("Seeding initial Organization and Admin User...");

        // 1. Create Default Organization
        Organization org = new Organization();
        org.setName("Finotero");
        org = organizationRepository.save(org);

        // 2. Create Admin User with Encoded Password
        User admin = new User();
        admin.setName("Finotero Admin");
        admin.setEmail(adminEmail);
        admin.setPasswordHash(passwordEncoder.encode("admin"));
        admin.setRole(UserRole.ADMIN);
        admin.setOrganization(org);
        admin.setIsActive(true);
        admin.setMustChangePassword(false);

        userRepository.save(admin);

        log.info("Successfully bootstrapped Finotero Organization and Admin user ({})", adminEmail);
    }
}