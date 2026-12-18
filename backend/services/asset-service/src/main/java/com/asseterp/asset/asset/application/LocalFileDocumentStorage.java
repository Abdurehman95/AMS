package com.asseterp.asset.asset.application;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class LocalFileDocumentStorage implements DocumentStorage {

    private static final Logger log = LoggerFactory.getLogger(LocalFileDocumentStorage.class);

    private final Path rootDirectory;

    public LocalFileDocumentStorage(
            @Value("${asseterp.documents.storage-root:./local-storage/documents}") String storageRoot) {
        this.rootDirectory = Path.of(storageRoot).toAbsolutePath().normalize();
    }

    @Override
    public StoredFile store(String storageKey, InputStream content) {
        Path target = resolveSafePath(storageKey);
        try {
            Files.createDirectories(target.getParent());
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long totalBytes = 0;
            try (DigestInputStream dis = new DigestInputStream(content, digest);
                 OutputStream out = Files.newOutputStream(target, StandardOpenOption.CREATE_NEW)) {
                byte[] buffer = new byte[8192];
                int read;
                while ((read = dis.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    totalBytes += read;
                }
            }
            if (totalBytes <= 0) {
                Files.deleteIfExists(target);
                throw new BusinessRuleException("EMPTY_DOCUMENT", HttpStatus.BAD_REQUEST, "Uploaded document is empty.");
            }
            String checksum = HexFormat.of().formatHex(digest.digest());
            return new StoredFile(storageKey, totalBytes, checksum);
        } catch (NoSuchAlgorithmException | IOException ex) {
            throw new IllegalStateException("Failed to store document", ex);
        }
    }

    @Override
    public Resource load(String storageKey) {
        Path target = resolveSafePath(storageKey);
        if (!Files.exists(target) || !Files.isRegularFile(target)) {
            log.error("Document metadata points to missing file for storageKey={}", storageKey);
            throw new ResourceNotFoundException("DOCUMENT_CONTENT_MISSING", "Stored document content could not be found.");
        }
        return new FileSystemResource(target);
    }

    @Override
    public void deleteIfExists(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        try {
            Path target = resolveSafePath(storageKey);
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            log.warn("Failed to remove stored file for storageKey={}: {}", storageKey, ex.getMessage());
        }
    }

    private Path resolveSafePath(String storageKey) {
        Path resolved = rootDirectory.resolve(storageKey).normalize();
        if (!resolved.startsWith(rootDirectory)) {
            throw new BusinessRuleException("INVALID_STORAGE_KEY", HttpStatus.BAD_REQUEST, "Invalid storage key.");
        }
        return resolved;
    }
}

