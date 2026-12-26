package com.asseterp.maintenance.config;

import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class IdentifierConfig {

    public static final String PREFIX_MAINTENANCE = "MNT";
    public static final String SEQ_MAINTENANCE = "seq_maintenance_reference";

    @Bean
    public BusinessIdentifierGenerator businessIdentifierGenerator(JdbcTemplate jdbcTemplate) {
        return new BusinessIdentifierGenerator(jdbcTemplate);
    }
}

