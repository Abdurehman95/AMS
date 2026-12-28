package com.asseterp.asset.asset.api;

import com.asseterp.asset.asset.api.dto.AssetDocumentResponse;
import com.asseterp.asset.asset.api.dto.AssetResponse;
import com.asseterp.asset.asset.api.dto.RegisterAssetBatchRequest;
import com.asseterp.asset.asset.api.dto.RegisterAssetRequest;
import com.asseterp.asset.asset.api.dto.UpdateAssetMetadataRequest;
import com.asseterp.asset.asset.application.AssetDocumentService;
import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.common.api.ApiResponse;
import com.asseterp.common.logging.CorrelationIdHolder;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/assets")
public class AssetController {

    private final AssetService assetService;
    private final AssetDocumentService assetDocumentService;

    public AssetController(AssetService assetService, AssetDocumentService assetDocumentService) {
        this.assetService = assetService;
        this.assetDocumentService = assetDocumentService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_REGISTER_UPDATE')")
    public ApiResponse<AssetResponse> register(
            @Valid @RequestBody RegisterAssetRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset registered",
                assetService.register(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping("/batch")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_REGISTER_UPDATE')")
    public ApiResponse<List<AssetResponse>> registerBatch(
            @Valid @RequestBody RegisterAssetBatchRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Assets registered",
                assetService.registerBatch(request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_READ')")
    public ApiResponse<PageResponse<AssetResponse>> search(
            @RequestParam(required = false) String assetTag,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long hardwareModelId,
            @RequestParam(required = false) AssetStatus status,
            @RequestParam(required = false) AssetCondition condition,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String custodianSubjectId,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate acquiredFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate acquiredTo,
            Pageable pageable,
            Authentication authentication) {
        return ApiResponse.ok(
                "Assets retrieved",
                assetService.search(
                        assetTag, name, categoryId, hardwareModelId, status, condition,
                        departmentId, custodianSubjectId, location, acquiredFrom, acquiredTo,
                        pageable, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_READ')")
    public ApiResponse<AssetResponse> getById(@PathVariable Long id, Authentication authentication) {
        return ApiResponse.ok(
                "Asset retrieved",
                assetService.getById(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_REGISTER_UPDATE')")
    public ApiResponse<AssetResponse> updateMetadata(
            @PathVariable Long id,
            @Valid @RequestBody UpdateAssetMetadataRequest request,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Asset metadata updated",
                assetService.updateMetadata(id, request, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_REGISTER_UPDATE')")
    public ApiResponse<AssetDocumentResponse> uploadDocument(
            @PathVariable Long id,
            @RequestParam("documentType") String documentType,
            @RequestParam("file") MultipartFile file,
            Authentication authentication) {
        String actor = SecuritySubjectUtils.requireSubject(authentication);
        return ApiResponse.ok(
                "Document uploaded",
                assetDocumentService.upload(id, documentType, file, actor),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/documents")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_READ')")
    public ApiResponse<List<AssetDocumentResponse>> listDocuments(
            @PathVariable Long id,
            Authentication authentication) {
        return ApiResponse.ok(
                "Asset documents retrieved",
                assetDocumentService.list(id, authentication),
                CorrelationIdHolder.getCurrentCorrelationId());
    }

    @GetMapping("/{id}/documents/{documentId}")
    @PreAuthorize("@authz.hasPermission(authentication, 'ASSET_READ')")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable Long id,
            @PathVariable Long documentId,
            Authentication authentication) {
        AssetDocumentService.LoadedDocument loaded = assetDocumentService.download(id, documentId, authentication);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(loaded.metadata().getContentType()))
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(loaded.metadata().getFileName())
                        .build()
                        .toString())
                .body(loaded.resource());
    }
}

