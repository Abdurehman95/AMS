package com.asseterp.reporting.api;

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
    @PreAuthorize("hasAnyRole('SYSTEM_ADMIN','AUDITOR','AUTHORIZED_MANAGER','ASSET_OFFICER')")
    public ApiResponse<Map<String, String>> status() {
        return ApiResponse.ok(
                "Foundation operational",
                Map.of("service", "reporting-service", "status", "FOUNDATION_READY"),
                CorrelationIdHolder.getCurrentCorrelationId());
    }
}

