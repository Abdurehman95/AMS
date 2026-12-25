package com.asseterp.asset.asset.application;

import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

public final class AssetSpecifications {

    private AssetSpecifications() {
    }

    public static Specification<Asset> withFilters(
            String assetTag,
            String name,
            Long categoryId,
            AssetStatus status,
            AssetCondition condition,
            Long departmentId,
            String custodianSubjectId,
            String location,
            LocalDate acquiredFrom,
            LocalDate acquiredTo) {
        return withFilters(assetTag, name, categoryId, null, status, condition,
                departmentId, custodianSubjectId, location, acquiredFrom, acquiredTo);
    }

    public static Specification<Asset> withFilters(
            String assetTag,
            String name,
            Long categoryId,
            Long hardwareModelId,
            AssetStatus status,
            AssetCondition condition,
            Long departmentId,
            String custodianSubjectId,
            String location,
            LocalDate acquiredFrom,
            LocalDate acquiredTo) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (assetTag != null && !assetTag.isBlank()) {
                predicates.add(cb.like(
                        cb.upper(root.get("assetTag")),
                        "%" + assetTag.trim().toUpperCase(Locale.ROOT) + "%"));
            }
            if (name != null && !name.isBlank()) {
                predicates.add(cb.like(
                        cb.lower(root.get("name")),
                        "%" + name.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (hardwareModelId != null) {
                predicates.add(cb.equal(root.get("hardwareModel").get("id"), hardwareModelId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (condition != null) {
                predicates.add(cb.equal(root.get("currentCondition"), condition));
            }
            if (location != null && !location.isBlank()) {
                predicates.add(cb.like(
                        cb.lower(root.get("location")),
                        "%" + location.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (acquiredFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("acquisitionDate"), acquiredFrom));
            }
            if (acquiredTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("acquisitionDate"), acquiredTo));
            }
            if (departmentId != null || (custodianSubjectId != null && !custodianSubjectId.isBlank())) {
                Subquery<Long> subquery = query.subquery(Long.class);
                Root<AssetAssignment> assignment = subquery.from(AssetAssignment.class);
                List<Predicate> subPredicates = new ArrayList<>();
                subPredicates.add(cb.equal(assignment.get("asset").get("id"), root.get("id")));
                subPredicates.add(assignment.get("status").in(
                        AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE));
                if (departmentId != null) {
                    subPredicates.add(cb.equal(assignment.get("department").get("id"), departmentId));
                }
                if (custodianSubjectId != null && !custodianSubjectId.isBlank()) {
                    subPredicates.add(cb.equal(assignment.get("custodianSubjectId"), custodianSubjectId.trim()));
                }
                subquery.select(assignment.get("asset").get("id")).where(subPredicates.toArray(Predicate[]::new));
                predicates.add(cb.exists(subquery));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}

