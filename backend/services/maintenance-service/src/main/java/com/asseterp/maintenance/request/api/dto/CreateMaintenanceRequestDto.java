package com.asseterp.maintenance.request.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.asseterp.maintenance.request.domain.MaintenancePriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record CreateMaintenanceRequestDto(
        @NotNull Long assetId,
        @NotBlank @Size(max = 2000) String problemDescription,
        MaintenancePriority priority,
        boolean majorMaintenance
) {
}

