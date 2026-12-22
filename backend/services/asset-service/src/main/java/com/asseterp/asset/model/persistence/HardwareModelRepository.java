package com.asseterp.asset.model.persistence;

import com.asseterp.asset.model.domain.HardwareModel;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface HardwareModelRepository
        extends JpaRepository<HardwareModel, Long>, JpaSpecificationExecutor<HardwareModel> {

    boolean existsByModelCodeIgnoreCase(String modelCode);

    @EntityGraph(attributePaths = {"category"})
    Optional<HardwareModel> findWithCategoryById(Long id);
}

