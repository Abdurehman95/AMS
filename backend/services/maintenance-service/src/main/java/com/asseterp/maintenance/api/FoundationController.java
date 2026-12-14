package com.asseterp.maintenance.api;

import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/foundation")
public class FoundationController {

    @GetMapping("/status")
    @PreAuthorize("hasAnyRole('SYSTEM_ADMIN','ASSET_OFFICER','WORKSHOP_TECHNICIAN','AUDITOR')")
    public ApiResponse<Map<String, String>> status() {
        return ApiResponse.ok(
                "Foundation operational",
                Map.of("service", "maintenance-service", "status", "FOUNDATION_READY"),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

