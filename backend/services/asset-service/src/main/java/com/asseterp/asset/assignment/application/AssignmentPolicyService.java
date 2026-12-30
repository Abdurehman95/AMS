package com.asseterp.asset.assignment.application;

import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.AssignedAssetSnapshot;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.AssignmentExceptionResponse;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CategoryAssignmentUsage;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CreateAssignmentExceptionRequest;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CustodianAssignmentSummaryResponse;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.DecideAssignmentExceptionRequest;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentExceptionStatus;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.assignment.persistence.AssignmentLimitExceptionRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.config.IdentifierConfig;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import javax.sql.DataSource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssignmentPolicyService {

    public static final List<AssignmentStatus> OPEN_STATUSES =
            List.of(AssignmentStatus.PENDING_CONFIRMATION, AssignmentStatus.ACTIVE);

    private static final Set<String> ALLOWED_EXCEPTION_SORT_FIELDS =
            Set.of("id", "createdAt", "decidedAt", "status");
    private static final Sort DEFAULT_EXCEPTION_SORT =
            Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final AssetAssignmentRepository assignmentRepository;
    private final AssignmentLimitExceptionRepository exceptionRepository;
    private final AssetCategoryRepository categoryRepository;
    private final AssetRepository assetRepository;
    private final DepartmentService departmentService;
    private final CustodianEligibilityValidator custodianEligibilityValidator;
    private final BusinessIdentifierGenerator identifierGenerator;
    private final AuditPublisher auditPublisher;
    private final JdbcTemplate jdbcTemplate;
    private volatile Boolean postgresDatabase;

    public AssignmentPolicyService(
            AssetAssignmentRepository assignmentRepository,
            AssignmentLimitExceptionRepository exceptionRepository,
            AssetCategoryRepository categoryRepository,
            AssetRepository assetRepository,
            DepartmentService departmentService,
            CustodianEligibilityValidator custodianEligibilityValidator,
            BusinessIdentifierGenerator identifierGenerator,
            AuditPublisher auditPublisher,
            JdbcTemplate jdbcTemplate) {
        this.assignmentRepository = assignmentRepository;
        this.exceptionRepository = exceptionRepository;
        this.categoryRepository = categoryRepository;
        this.assetRepository = assetRepository;
        this.departmentService = departmentService;
        this.custodianEligibilityValidator = custodianEligibilityValidator;
        this.identifierGenerator = identifierGenerator;
        this.auditPublisher = auditPublisher;
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Acquires a PostgreSQL transaction-scoped advisory lock keyed on (custodian, category)
     * so concurrent assignment attempts for different assets in the same category serialize safely.
     */
    public void acquireCustodianCategoryLock(String custodianSubjectId, Long categoryId) {
        if (custodianSubjectId == null || categoryId == null || jdbcTemplate == null || !isPostgres()) {
            return;
        }
        String lockKey = "assign-limit:" + custodianSubjectId.trim() + ":" + categoryId;
        jdbcTemplate.query("SELECT pg_advisory_xact_lock(hashtext(?))", rs -> null, lockKey);
    }

    private boolean isPostgres() {
        Boolean cached = postgresDatabase;
        if (cached != null) {
            return cached;
        }
        DataSource dataSource = jdbcTemplate.getDataSource();
        if (dataSource == null) {
            postgresDatabase = false;
            return false;
        }
        try (Connection connection = dataSource.getConnection()) {
            String product = connection.getMetaData().getDatabaseProductName();
            boolean pg = product != null && product.toLowerCase(Locale.ROOT).contains("postgresql");
            postgresDatabase = pg;
            return pg;
        } catch (SQLException ex) {
            postgresDatabase = false;
            return false;
        }
    }

    /**
     * Validates category assignment policy for a single asset assignment to the given custodian.
     * When the limit is reached and a valid approved exception is supplied, returns the locked
     * exception so the caller can mark it CONSUMED after persisting the assignment.
     */
    @Transactional
    public Optional<AssignmentLimitException> validateAndResolveException(
            String custodianSubjectId,
            Asset asset,
            Long exceptionRequestId) {
        AssetCategory category = asset.getCategory();
        if (category == null || category.getMaxActivePerEmployee() == null) {
            return Optional.empty();
        }
        String cleanCustodian = custodianSubjectId.trim();
        int limit = category.getMaxActivePerEmployee();
        acquireCustodianCategoryLock(cleanCustodian, category.getId());

        long openCount = assignmentRepository.countByCustodianAndCategoryAndStatusIn(
                cleanCustodian, category.getId(), OPEN_STATUSES);

        if (openCount < limit) {
            return Optional.empty();
        }

        if (exceptionRequestId == null) {
            throw new ResourceConflictException(
                    "ASSIGNMENT_LIMIT_EXCEEDED",
                    buildLimitExceededMessage(category, openCount, limit));
        }

        AssignmentLimitException ex = exceptionRepository.findByIdForUpdate(exceptionRequestId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Assignment limit exception not found: " + exceptionRequestId));

        validateExceptionEligibility(ex, cleanCustodian, category.getId(), asset.getId());
        return Optional.of(ex);
    }

    /**
     * Pre-validates an onboarding kit batch (aggregated by category) BEFORE deducting inventory
     * or creating any assignment. Locks all involved categories in ascending ID order to avoid deadlocks.
     * Returns the locked approved exceptions keyed by ID for allocation across excess units.
     */
    @Transactional
    public List<AssignmentLimitException> validateKitBatch(
            String employeeSubjectId,
            Map<Long, Integer> kitQtyByCategoryId,
            List<Long> exceptionRequestIds) {
        String cleanEmployee = employeeSubjectId.trim();
        Map<Long, Integer> sortedQtyByCategory = new TreeMap<>(kitQtyByCategoryId);

        List<AssignmentLimitException> lockedExceptions = new ArrayList<>();
        if (exceptionRequestIds != null && !exceptionRequestIds.isEmpty()) {
            Set<Long> uniqueIds = new LinkedHashSet<>(exceptionRequestIds);
            for (Long exId : uniqueIds) {
                if (exId == null) {
                    continue;
                }
                AssignmentLimitException ex = exceptionRepository.findByIdForUpdate(exId)
                        .orElseThrow(() -> new ResourceNotFoundException(
                                "Assignment limit exception not found: " + exId));
                if (ex.getStatus() == AssignmentExceptionStatus.CONSUMED) {
                    throw new ResourceConflictException(
                            "EXCEPTION_ALREADY_CONSUMED",
                            "Exception " + ex.getExceptionReference() + " has already been used.");
                }
                if (ex.getStatus() != AssignmentExceptionStatus.APPROVED || ex.getDecidedBySubjectId() == null) {
                    throw new ResourceConflictException(
                            "EXCEPTION_NOT_APPROVED",
                            "Exception " + ex.getExceptionReference() + " is not approved (" + ex.getStatus() + ").");
                }
                if (!cleanEmployee.equals(ex.getCustodianSubjectId())) {
                    throw new BusinessRuleException(
                            "EXCEPTION_CUSTODIAN_MISMATCH",
                            HttpStatus.UNPROCESSABLE_ENTITY,
                            "Exception " + ex.getExceptionReference() + " does not belong to the selected employee.");
                }
                lockedExceptions.add(ex);
            }
        }

        for (Map.Entry<Long, Integer> entry : sortedQtyByCategory.entrySet()) {
            Long categoryId = entry.getKey();
            int kitQty = entry.getValue();
            if (categoryId == null || kitQty <= 0) {
                continue;
            }
            AssetCategory category = categoryRepository.findById(categoryId).orElse(null);
            if (category == null || category.getMaxActivePerEmployee() == null) {
                continue;
            }
            int limit = category.getMaxActivePerEmployee();
            acquireCustodianCategoryLock(cleanEmployee, categoryId);
            long openCount = assignmentRepository.countByCustodianAndCategoryAndStatusIn(
                    cleanEmployee, categoryId, OPEN_STATUSES);
            long excess = (openCount + kitQty) - limit;
            if (excess <= 0) {
                continue;
            }
            long matchingApproved = lockedExceptions.stream()
                    .filter(ex -> ex.getAssetCategory().getId().equals(categoryId))
                    .count();
            if (matchingApproved < excess) {
                throw new ResourceConflictException(
                        "ASSIGNMENT_LIMIT_EXCEEDED",
                        "Cannot issue onboarding kit: employee already has " + openCount
                                + " active/pending " + category.getName().toLowerCase(Locale.ROOT)
                                + " assignment(s), and this kit adds " + kitQty
                                + ". The default maximum allowed is " + limit
                                + " per employee. Provide " + excess
                                + " approved exception(s) for " + category.getName() + " to proceed.");
            }
        }
        return lockedExceptions;
    }

    @Transactional
    public void markExceptionConsumed(AssignmentLimitException exception, Long assignmentId) {
        exception.markConsumed(assignmentId);
        AssignmentLimitException saved = exceptionRepository.saveAndFlush(exception);
        auditPublisher.publish(
                "ASSIGNMENT_LIMIT_EXCEPTION",
                saved.getId(),
                "CONSUME_ASSIGNMENT_EXCEPTION",
                Map.of(
                        "exceptionReference", saved.getExceptionReference(),
                        "assignmentId", assignmentId,
                        "custodianSubjectId", saved.getCustodianSubjectId(),
                        "assetCategoryId", saved.getAssetCategory().getId()));
    }

    @Transactional(readOnly = true)
    public CustodianAssignmentSummaryResponse getCustodianSummary(
            String custodianSubjectId,
            Authentication authentication) {
        String targetSubject = custodianSubjectId != null ? custodianSubjectId.trim() : "";
        if (AssetService.isCustodianOnly(authentication)) {
            targetSubject = SecuritySubjectUtils.requireSubject(authentication);
        } else if (targetSubject.isEmpty()) {
            targetSubject = SecuritySubjectUtils.requireSubject(authentication);
        }

        List<AssetAssignment> openAssignments = assignmentRepository
                .findByCustodianSubjectIdAndStatusInOrderByAssignedAtDesc(targetSubject, OPEN_STATUSES);

        Map<Long, CategoryAccumulator> accumulators = new LinkedHashMap<>();
        List<AssignedAssetSnapshot> snapshots = new ArrayList<>();

        for (AssetAssignment aa : openAssignments) {
            Asset asset = aa.getAsset();
            AssetCategory cat = asset.getCategory();
            Long catId = cat != null ? cat.getId() : null;
            String catCode = cat != null ? cat.getCode() : "UNCATEGORIZED";
            String catName = cat != null ? cat.getName() : "Uncategorized";
            Integer limit = cat != null ? cat.getMaxActivePerEmployee() : null;

            snapshots.add(new AssignedAssetSnapshot(
                    aa.getId(),
                    asset.getId(),
                    asset.getAssetTag(),
                    asset.getName(),
                    catId,
                    catCode,
                    catName,
                    aa.getStatus().name()));

            if (catId != null) {
                CategoryAccumulator acc = accumulators.computeIfAbsent(
                        catId, k -> new CategoryAccumulator(catId, catCode, catName, limit));
                if (aa.getStatus() == AssignmentStatus.ACTIVE) {
                    acc.activeCount++;
                } else if (aa.getStatus() == AssignmentStatus.PENDING_CONFIRMATION) {
                    acc.pendingCount++;
                }
            }
        }

        List<CategoryAssignmentUsage> usage = accumulators.values().stream()
                .map(CategoryAccumulator::toDto)
                .toList();

        List<AssignmentExceptionResponse> approvedExceptions = exceptionRepository
                .search(AssignmentExceptionStatus.APPROVED, targetSubject, null, Pageable.unpaged())
                .getContent()
                .stream()
                .map(AssignmentExceptionResponse::from)
                .toList();

        return new CustodianAssignmentSummaryResponse(
                targetSubject,
                openAssignments.size(),
                usage,
                snapshots,
                approvedExceptions);
    }

    @Transactional
    public AssignmentExceptionResponse createException(
            CreateAssignmentExceptionRequest request,
            String actorSubjectId) {
        String cleanCustodian = request.custodianSubjectId().trim();
        Department department = departmentService.requireDepartment(request.departmentId());
        custodianEligibilityValidator.requireEligibleCustodianForDepartment(department, cleanCustodian);

        AssetCategory category = categoryRepository.findById(request.assetCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Asset category not found: " + request.assetCategoryId()));

        if (category.getMaxActivePerEmployee() == null) {
            throw new BusinessRuleException(
                    "NO_ASSIGNMENT_LIMIT",
                    HttpStatus.BAD_REQUEST,
                    "Category '" + category.getName() + "' allows multiple active assignments and does not require an exception.");
        }

        Asset asset = null;
        if (request.assetId() != null) {
            asset = assetRepository.findWithDetailsById(request.assetId())
                    .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + request.assetId()));
            if (asset.getCategory() == null || !asset.getCategory().getId().equals(category.getId())) {
                throw new BusinessRuleException(
                        "EXCEPTION_ASSET_CATEGORY_MISMATCH",
                        HttpStatus.BAD_REQUEST,
                        "Selected asset does not belong to category '" + category.getName() + "'.");
            }
        }

        long currentOpenCount = assignmentRepository.countByCustodianAndCategoryAndStatusIn(
                cleanCustodian, category.getId(), OPEN_STATUSES);

        String ref = identifierGenerator.nextId(
                IdentifierConfig.PREFIX_ASSIGNMENT_EXCEPTION,
                IdentifierConfig.SEQ_ASSIGNMENT_EXCEPTION);

        AssignmentLimitException created = AssignmentLimitException.create(
                ref,
                cleanCustodian,
                department,
                category,
                asset,
                actorSubjectId,
                request.reason(),
                (int) currentOpenCount,
                category.getMaxActivePerEmployee());

        AssignmentLimitException saved = exceptionRepository.saveAndFlush(created);
        auditPublisher.publish(
                "ASSIGNMENT_LIMIT_EXCEPTION",
                saved.getId(),
                "REQUEST_ASSIGNMENT_EXCEPTION",
                Map.of(
                        "exceptionReference", saved.getExceptionReference(),
                        "custodianSubjectId", cleanCustodian,
                        "assetCategoryId", category.getId(),
                        "currentOpenCount", currentOpenCount,
                        "policyLimit", category.getMaxActivePerEmployee()));
        return AssignmentExceptionResponse.from(saved);
    }

    @Transactional
    public AssignmentExceptionResponse decideException(
            Long id,
            DecideAssignmentExceptionRequest request,
            String managerSubjectId) {
        AssignmentLimitException ex = exceptionRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment limit exception not found: " + id));

        if (ex.getStatus() != AssignmentExceptionStatus.PENDING_APPROVAL) {
            throw new ResourceConflictException(
                    "EXCEPTION_NOT_PENDING",
                    "Only PENDING_APPROVAL exceptions can be decided.");
        }
        if (managerSubjectId.equals(ex.getRequestedBySubjectId())) {
            throw new ForbiddenOperationException(
                    "SELF_APPROVAL_FORBIDDEN",
                    "A requester cannot approve or reject their own exception request.");
        }
        if (Boolean.FALSE.equals(request.approved())
                && (request.notes() == null || request.notes().isBlank())) {
            throw new BusinessRuleException(
                    "DECISION_NOTES_REQUIRED",
                    HttpStatus.BAD_REQUEST,
                    "Rejection remarks are required when rejecting an exception request.");
        }

        if (Boolean.TRUE.equals(request.approved())) {
            ex.approve(managerSubjectId, request.notes());
        } else {
            ex.reject(managerSubjectId, request.notes());
        }
        AssignmentLimitException saved = exceptionRepository.saveAndFlush(ex);
        auditPublisher.publish(
                "ASSIGNMENT_LIMIT_EXCEPTION",
                saved.getId(),
                Boolean.TRUE.equals(request.approved())
                        ? "APPROVE_ASSIGNMENT_EXCEPTION"
                        : "REJECT_ASSIGNMENT_EXCEPTION",
                Map.of(
                        "exceptionReference", saved.getExceptionReference(),
                        "status", saved.getStatus().name(),
                        "custodianSubjectId", saved.getCustodianSubjectId(),
                        "assetCategoryId", saved.getAssetCategory().getId()));
        return AssignmentExceptionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssignmentExceptionResponse> searchExceptions(
            AssignmentExceptionStatus status,
            String custodianSubjectId,
            Long categoryId,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_EXCEPTION_SORT_FIELDS, DEFAULT_EXCEPTION_SORT);
        String cleanCustodian = custodianSubjectId != null && !custodianSubjectId.isBlank()
                ? custodianSubjectId.trim() : null;
        return PageResponse.from(exceptionRepository
                .search(status, cleanCustodian, categoryId, validated)
                .map(AssignmentExceptionResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<AssignmentExceptionResponse> listPendingExceptions(Pageable pageable) {
        return searchExceptions(AssignmentExceptionStatus.PENDING_APPROVAL, null, null, pageable);
    }

    private void validateExceptionEligibility(
            AssignmentLimitException ex,
            String custodianSubjectId,
            Long categoryId,
            Long assetId) {
        if (ex.getStatus() == AssignmentExceptionStatus.CONSUMED) {
            throw new ResourceConflictException(
                    "EXCEPTION_ALREADY_CONSUMED",
                    "Exception " + ex.getExceptionReference() + " has already been consumed by another assignment.");
        }
        if (ex.getStatus() != AssignmentExceptionStatus.APPROVED || ex.getDecidedBySubjectId() == null) {
            throw new ResourceConflictException(
                    "EXCEPTION_NOT_APPROVED",
                    "Exception " + ex.getExceptionReference() + " is not approved (current status: " + ex.getStatus() + ").");
        }
        if (!custodianSubjectId.equals(ex.getCustodianSubjectId())) {
            throw new BusinessRuleException(
                    "EXCEPTION_CUSTODIAN_MISMATCH",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Exception " + ex.getExceptionReference() + " is approved for a different employee.");
        }
        if (!categoryId.equals(ex.getAssetCategory().getId())) {
            throw new BusinessRuleException(
                    "EXCEPTION_CATEGORY_MISMATCH",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Exception " + ex.getExceptionReference() + " is approved for a different asset category.");
        }
        if (ex.getAsset() != null && assetId != null && !ex.getAsset().getId().equals(assetId)) {
            throw new BusinessRuleException(
                    "EXCEPTION_ASSET_MISMATCH",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Exception " + ex.getExceptionReference() + " is restricted to asset " + ex.getAsset().getAssetTag() + ".");
        }
    }

    private String buildLimitExceededMessage(AssetCategory category, long openCount, int limit) {
        String catLower = category.getName().toLowerCase(Locale.ROOT);
        return "This employee already has " + openCount + " active/pending " + catLower
                + " assignment(s). The default maximum allowed is " + limit + " " + catLower
                + " per employee. An authorized exception is required to assign another " + catLower + ".";
    }

    private static final class CategoryAccumulator {
        private final Long categoryId;
        private final String categoryCode;
        private final String categoryName;
        private final Integer maxActivePerEmployee;
        private long activeCount;
        private long pendingCount;

        private CategoryAccumulator(Long categoryId, String categoryCode, String categoryName, Integer maxActivePerEmployee) {
            this.categoryId = categoryId;
            this.categoryCode = categoryCode;
            this.categoryName = categoryName;
            this.maxActivePerEmployee = maxActivePerEmployee;
        }

        private CategoryAssignmentUsage toDto() {
            long total = activeCount + pendingCount;
            boolean reached = maxActivePerEmployee != null && total >= maxActivePerEmployee;
            return new CategoryAssignmentUsage(
                    categoryId,
                    categoryCode,
                    categoryName,
                    activeCount,
                    pendingCount,
                    total,
                    maxActivePerEmployee,
                    reached);
        }
    }
}

