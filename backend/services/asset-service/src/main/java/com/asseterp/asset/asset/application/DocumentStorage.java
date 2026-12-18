package com.asseterp.asset.asset.application;

import java.io.InputStream;
import org.springframework.core.io.Resource;

/**
 * Storage abstraction keeping physical file persistence decoupled from PostgreSQL metadata.
 */
public interface DocumentStorage {

    StoredFile store(String storageKey, InputStream content);

    Resource load(String storageKey);

    default void deleteIfExists(String storageKey) {
    }

    record StoredFile(String storageKey, long sizeBytes, String checksumSha256) {
    }
}

