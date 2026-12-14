package com.asseterp.asset.asset.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "asset_documents")
public class AssetDocument extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Column(name = "document_type", nullable = false, length = 40)
    private String documentType;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "storage_key", nullable = false, unique = true, length = 500)
    private String storageKey;

    @Column(name = "content_type", nullable = false, length = 120)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "checksum_sha256", length = 64)
    private String checksumSha256;

    @Column(name = "uploaded_by", nullable = false, length = 100)
    private String uploadedBy;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt;

    protected AssetDocument() {
    }

    public static AssetDocument create(
            Asset asset,
            String documentType,
            String fileName,
            String storageKey,
            String contentType,
            long sizeBytes,
            String checksumSha256,
            String uploadedBy) {
        AssetDocument doc = new AssetDocument();
        doc.asset = Objects.requireNonNull(asset, "asset");
        doc.documentType = Objects.requireNonNull(documentType, "documentType").trim();
        doc.fileName = Objects.requireNonNull(fileName, "fileName").trim();
        doc.storageKey = Objects.requireNonNull(storageKey, "storageKey").trim();
        doc.contentType = Objects.requireNonNull(contentType, "contentType").trim();
        doc.sizeBytes = sizeBytes;
        doc.checksumSha256 = checksumSha256;
        doc.uploadedBy = Objects.requireNonNull(uploadedBy, "uploadedBy");
        doc.uploadedAt = Instant.now();
        return doc;
    }

    public Long getId() {
        return id;
    }

    public Asset getAsset() {
        return asset;
    }

    public String getDocumentType() {
        return documentType;
    }

    public String getFileName() {
        return fileName;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public String getContentType() {
        return contentType;
    }

    public long getSizeBytes() {
        return sizeBytes;
    }

    public String getChecksumSha256() {
        return checksumSha256;
    }

    public String getUploadedBy() {
        return uploadedBy;
    }

    public Instant getUploadedAt() {
        return uploadedAt;
    }
}

