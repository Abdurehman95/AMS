package com.asseterp.asset.kit.persistence;

import com.asseterp.asset.kit.domain.OnboardingKitIssue;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingKitIssueRepository extends JpaRepository<OnboardingKitIssue, Long> {

    Optional<OnboardingKitIssue> findByIdempotencyKey(String idempotencyKey);

    @EntityGraph(attributePaths = {"kit", "department", "lines"})
    Page<OnboardingKitIssue> findAllByOrderByIssuedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"kit", "department", "lines"})
    Page<OnboardingKitIssue> findByEmployeeSubjectIdOrderByIssuedAtDesc(String employeeSubjectId, Pageable pageable);
}

