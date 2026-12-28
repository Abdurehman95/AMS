package com.asseterp.asset.asset.application;

import com.asseterp.asset.asset.api.dto.AssetDocumentResponse;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetDocument;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetDocumentRepository;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AssetDocumentService {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/png",
            "image/jpeg",
            "text/plain",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final AssetService assetService;
    private final AssetDocumentRepository documentRepository;
    private final AssetAssignmentRepository assignmentRepository;
    private final DocumentStorage documentStorage;
    private final AuditPublisher auditPublisher;
    private final long maxSizeBytes;

    public AssetDocumentService(
            AssetService assetService,
            AssetDocumentRepository documentRepository,
            AssetAssignmentRepository assignmentRepository,
            DocumentStorage documentStorage,
            AuditPublisher auditPublisher,
            @Value("${asseterp.documents.max-size-bytes:10485760}") long maxSizeBytes) {
        this.assetService = assetService;
        this.documentRepository = documentRepository;
        this.assignmentRepository = assignmentRepository;
        this.documentStorage = documentStorage;
        this.auditPublisher = auditPublisher;
        this.maxSizeBytes = maxSizeBytes;
    }

    @Transactional
    public AssetDocumentResponse upload(
            Long assetId,
            String documentType,
            MultipartFile file,
            String actorSubjectId) {
        Asset asset = assetService.requireAssetWithDetails(assetId);
        if (asset.getStatus() == AssetStatus.DISPOSED) {
            throw new ResourceConflictException(
                    "ASSET_DISPOSED",
                    "Documents cannot be uploaded to a disposed asset.");
        }
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("EMPTY_DOCUMENT", HttpStatus.BAD_REQUEST, "Uploaded file must not be empty.");
        }
        if (file.getSize() > maxSizeBytes) {
            throw new BusinessRuleException(
                    "DOCUMENT_TOO_LARGE",
                    HttpStatus.BAD_REQUEST,
                    "File exceeds maximum allowed size of " + maxSizeBytes + " bytes.");
        }
        String contentType = file.getContentType() != null
                ? file.getContentType().trim().toLowerCase(Locale.ROOT)
                : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new BusinessRuleException(
                    "UNSUPPORTED_DOCUMENT_TYPE",
                    HttpStatus.BAD_REQUEST,
                    "Unsupported document content type: " + contentType);
        }
        byte[] headerBytes;
        try (var in = file.getInputStream()) {
            headerBytes = in.readNBytes(16);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to inspect uploaded file", ex);
        }
        if (!matchesMagicBytes(contentType, headerBytes)) {
            throw new BusinessRuleException(
                    "DOCUMENT_CONTENT_MISMATCH",
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file content does not match the declared content type.");
        }
        if (documentType == null || documentType.isBlank() || documentType.trim().length() > 40) {
            throw new BusinessRuleException(
                    "INVALID_DOCUMENT_TYPE",
                    HttpStatus.BAD_REQUEST,
                    "Document type is required and must be at most 40 characters.");
        }

        String sanitizedFileName = sanitizeFileName(file.getOriginalFilename());
        String storageKey = "asset-" + assetId + "/" + UUID.randomUUID();
        DocumentStorage.StoredFile stored;
        try {
            stored = documentStorage.store(storageKey, file.getInputStream());
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read uploaded file", ex);
        }

        AssetDocument document = documentRepository.saveAndFlush(AssetDocument.create(
                asset,
                documentType.trim().toUpperCase(Locale.ROOT),
                sanitizedFileName,
                stored.storageKey(),
                contentType,
                stored.sizeBytes(),
                stored.checksumSha256(),
                actorSubjectId));

        auditPublisher.publish("ASSET_DOCUMENT", document.getId(), "UPLOAD_ASSET_DOCUMENT",
                Map.of("assetId", assetId, "documentType", document.getDocumentType(), "fileName", sanitizedFileName));

        return AssetDocumentResponse.from(document);
    }

    @Transactional(readOnly = true)
    public List<AssetDocumentResponse> list(Long assetId, Authentication authentication) {
        assetService.requireAssetWithDetails(assetId);
        enforceCustodianScope(assetId, authentication);
        return documentRepository.findByAssetIdOrderByUploadedAtDesc(assetId)
                .stream()
                .map(AssetDocumentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public LoadedDocument download(Long assetId, Long documentId, Authentication authentication) {
        assetService.requireAssetWithDetails(assetId);
        enforceCustodianScope(assetId, authentication);
        AssetDocument doc = documentRepository.findByIdAndAssetId(documentId, assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset document not found: " + documentId));
        Resource resource = documentStorage.load(doc.getStorageKey());
        return new LoadedDocument(doc, resource);
    }

    private void enforceCustodianScope(Long assetId, Authentication authentication) {
        if (AssetService.isCustodianOnly(authentication)) {
            String subject = SecuritySubjectUtils.requireSubject(authentication);
            AssetAssignment current = assignmentRepository
                    .findFirstByAssetIdAndStatusIn(
                            assetId, List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE))
                    .orElse(null);
            if (current == null || !subject.equals(current.getCustodianSubjectId())) {
                throw new ForbiddenOperationException("You do not have permission to access documents for this asset.");
            }
        }
    }

    private static boolean matchesMagicBytes(String contentType, byte[] header) {
        if (header == null || header.length == 0) {
            return false;
        }
        return switch (contentType) {
            case "application/pdf" -> header.length >= 4
                    && header[0] == '%' && header[1] == 'P' && header[2] == 'D' && header[3] == 'F';
            case "image/png" -> header.length >= 8
                    && (header[0] & 0xFF) == 0x89 && header[1] == 'P' && header[2] == 'N' && header[3] == 'G'
                    && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;
            case "image/jpeg" -> header.length >= 3
                    && (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF;
            case "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" -> header.length >= 4
                    && header[0] == 'P' && header[1] == 'K' && (header[2] == 0x03 || header[2] == 0x05 || header[2] == 0x07);
            case "text/plain" -> {
                for (byte b : header) {
                    if (b == 0x00) {
                        yield false;
                    }
                }
                yield true;
            }
            default -> false;
        };
    }

    private static String sanitizeFileName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            return "document";
        }
        String baseName = originalName.replace("\\", "/");
        int slash = baseName.lastIndexOf('/');
        if (slash >= 0) {
            baseName = baseName.substring(slash + 1);
        }
        String cleaned = baseName.replaceAll("[^A-Za-z0-9._-]", "_");
        return cleaned.isBlank() ? "document" : cleaned.substring(0, Math.min(cleaned.length(), 255));
    }

    public record LoadedDocument(AssetDocument metadata, Resource resource) {
    }
}

