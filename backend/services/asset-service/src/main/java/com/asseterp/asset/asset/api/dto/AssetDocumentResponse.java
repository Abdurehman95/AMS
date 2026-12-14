package com.asseterp.asset.asset.api.dto;

import com.asseterp.asset.asset.domain.AssetDocument;
import java.time.Instant;

public record AssetDocumentResponse(
        Long id,
        Long assetId,
        String documentType,
        String fileName,
        String contentType,
        long sizeBytes,
        String checksumSha256,
        String uploadedBy,
        Instant uploadedAt
) {
    public static AssetDocumentResponse from(AssetDocument doc) {
        return new AssetDocumentResponse(
                doc.getId(),
                doc.getAsset().getId(),
                doc.getDocumentType(),
                doc.getFileName(),
                doc.getContentType(),
                doc.getSizeBytes(),
                doc.getChecksumSha256(),
                doc.getUploadedBy(),
                doc.getUploadedAt());
    }
}

