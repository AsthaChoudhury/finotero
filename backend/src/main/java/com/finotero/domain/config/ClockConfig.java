package com.finotero.domain.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

// "Today" for business dates (login date, outcome date) is the team's
// calendar day, not the server's: on a UTC host, a file moved before 05:30
// IST would otherwise be stamped with yesterday's date.
@Configuration
public class ClockConfig {

    @Bean
    public Clock businessClock(@Value("${app.business-zone:Asia/Kolkata}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
