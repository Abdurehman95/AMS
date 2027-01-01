package com.asseterp.asset.assetreturn.domain;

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
@Table(name = "asset_return_attachments")
public class AssetReturnAttachment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_return_id", nullable = false)
    private AssetReturnRequest assetReturn;

    @Column(name = "asset_document_id", nullable = false)
    private Long assetDocumentId;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "content_type", length = 120)
    private String contentType;

    @Column(name = "uploaded_by_subject_id", nullable = false, length = 100)
    private String uploadedBySubjectId;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt;

    protected AssetReturnAttachment() {
    }

    public static AssetReturnAttachment link(
            AssetReturnRequest assetReturn,
            Long assetDocumentId,
            String fileName,
            String contentType,
            String uploadedBySubjectId) {
        AssetReturnAttachment row = new AssetReturnAttachment();
        row.assetReturn = Objects.requireNonNull(assetReturn, "assetReturn");
        row.assetDocumentId = Objects.requireNonNull(assetDocumentId, "assetDocumentId");
        row.fileName = Objects.requireNonNull(fileName, "fileName");
        row.contentType = contentType;
        row.uploadedBySubjectId = Objects.requireNonNull(uploadedBySubjectId, "uploadedBySubjectId");
        row.uploadedAt = Instant.now();
        return row;
    }

    public Long getId() { return id; }
    public AssetReturnRequest getAssetReturn() { return assetReturn; }
    public Long getAssetDocumentId() { return assetDocumentId; }
    public String getFileName() { return fileName; }
    public String getContentType() { return contentType; }
    public String getUploadedBySubjectId() { return uploadedBySubjectId; }
    public Instant getUploadedAt() { return uploadedAt; }
}

