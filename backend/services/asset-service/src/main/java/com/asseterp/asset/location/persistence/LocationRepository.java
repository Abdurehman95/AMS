package com.asseterp.asset.location.persistence;

import com.asseterp.asset.location.domain.Location;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface LocationRepository
        extends JpaRepository<Location, Long>, JpaSpecificationExecutor<Location> {

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByParentLocationId(Long parentLocationId);

    @EntityGraph(attributePaths = {"parentLocation"})
    Optional<Location> findWithParentById(Long id);
}

