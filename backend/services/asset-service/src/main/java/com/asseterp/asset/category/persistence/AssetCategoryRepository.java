package com.asseterp.asset.category.persistence;

import com.asseterp.asset.category.domain.AssetCategory;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetCategoryRepository extends JpaRepository<AssetCategory, Long> {

    Optional<AssetCategory> findByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByNameIgnoreCase(String name);

    @Query("""
            SELECT c FROM AssetCategory c
            WHERE (:active IS NULL OR c.active = :active)
              AND (:query IS NULL OR LOWER(c.name) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(c.code) LIKE LOWER(CONCAT('%', :query, '%')))
            """)
    Page<AssetCategory> search(@Param("active") Boolean active, @Param("query") String query, Pageable pageable);
}

