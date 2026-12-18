package com.asseterp.asset.employee.api;

import com.asseterp.asset.employee.api.dto.SelfProfileResponse;
import com.asseterp.asset.employee.api.dto.UpdateSelfProfileRequest;
import com.asseterp.asset.employee.application.SelfProfileService;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/employees/me")
public class SelfProfileController {

    private final SelfProfileService selfProfileService;

    public SelfProfileController(SelfProfileService selfProfileService) {
        this.selfProfileService = selfProfileService;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<SelfProfileResponse> getMyProfile(Authentication authentication) {
        return ApiResponse.ok(
                "Self profile retrieved",
                selfProfileService.getMyProfile(authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<SelfProfileResponse> updateMyProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateSelfProfileRequest request) {
        return ApiResponse.ok(
                "Self profile updated",
                selfProfileService.updateMyProfile(authentication, request),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<SelfProfileResponse> uploadAvatar(
            Authentication authentication,
            @RequestParam("file") MultipartFile file) {
        return ApiResponse.ok(
                "Profile picture uploaded",
                selfProfileService.uploadAvatar(authentication, file),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @DeleteMapping("/avatar")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<SelfProfileResponse> removeAvatar(Authentication authentication) {
        return ApiResponse.ok(
                "Profile picture removed",
                selfProfileService.removeAvatar(authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/avatar")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Resource> getMyAvatar(Authentication authentication) {
        SelfProfileService.LoadedAvatar loaded = selfProfileService.loadMyAvatar(authentication);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(loaded.contentType()))
                .body(loaded.resource());
    }
}

