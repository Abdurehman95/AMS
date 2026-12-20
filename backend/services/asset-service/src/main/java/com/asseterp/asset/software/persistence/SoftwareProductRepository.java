package com.asseterp.asset.software.persistence;

import com.asseterp.asset.software.domain.SoftwareProduct;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface SoftwareProductRepository
        extends JpaRepository<SoftwareProduct, Long>, JpaSpecificationExecutor<SoftwareProduct> {

    boolean existsByProductCodeIgnoreCase(String productCode);

    @EntityGraph(attributePaths = {"category"})
    Optional<SoftwareProduct> findWithDetailsById(Long id);

    @Override
    @EntityGraph(attributePaths = {"category"})
    Page<SoftwareProduct> findAll(Specification<SoftwareProduct> spec, Pageable pageable);
}

