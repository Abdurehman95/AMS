package com.asseterp.asset.config;

import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class IdentifierConfig {

    public static final String PREFIX_EMPLOYEE = "EMP";
    public static final String SEQ_EMPLOYEE = "seq_employee_code";

    public static final String PREFIX_ASSET = "AST";
    public static final String SEQ_ASSET = "seq_asset_tag";

    public static final String PREFIX_TRANSFER = "TRF";
    public static final String SEQ_TRANSFER = "seq_transfer_reference";

    public static final String PREFIX_DISPOSAL = "DSP";
    public static final String SEQ_DISPOSAL = "seq_disposal_reference";

    public static final String PREFIX_KIT_ISSUE = "KIT";
    public static final String SEQ_KIT_ISSUE = "seq_kit_issue_reference";

    public static final String PREFIX_LICENSE = "LIC";
    public static final String SEQ_LICENSE = "seq_license_code";

    public static final String PREFIX_LICENSE_RESERVATION = "RES";
    public static final String SEQ_LICENSE_RESERVATION = "seq_license_reservation_ref";

    public static final String PREFIX_INVENTORY = "INV";
    public static final String SEQ_INVENTORY = "seq_inventory_sku";

    public static final String PREFIX_SOFTWARE_REQUEST = "SWR";
    public static final String SEQ_SOFTWARE_REQUEST = "seq_software_request_ref";
    public static final String PREFIX_DEACTIVATION_TASK = "DTK";
    public static final String SEQ_DEACTIVATION_TASK = "seq_offboarding_deactivation_task_ref";

    public static final String PREFIX_ASSIGNMENT_EXCEPTION = "EXC";
    public static final String SEQ_ASSIGNMENT_EXCEPTION = "seq_assignment_exception_ref";

    @Bean
    public BusinessIdentifierGenerator businessIdentifierGenerator(JdbcTemplate jdbcTemplate) {
        return new BusinessIdentifierGenerator(jdbcTemplate);
    }
}

