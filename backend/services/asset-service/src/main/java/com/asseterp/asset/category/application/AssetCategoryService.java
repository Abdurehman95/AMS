package com.asseterp.asset.category.application;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.api.dto.AssetCategoryResponse;
import com.asseterp.asset.category.api.dto.CreateAssetCategoryRequest;
import com.asseterp.asset.category.api.dto.UpdateAssetCategoryRequest;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetCategoryService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "code", "name", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name").and(Sort.by("id"));

    private final AssetCategoryRepository categoryRepository;
    private final AuditPublisher auditPublisher;

    public AssetCategoryService(AssetCategoryRepository categoryRepository, AuditPublisher auditPublisher) {
        this.categoryRepository = categoryRepository;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public AssetCategoryResponse create(CreateAssetCategoryRequest request) {
        String normalizedCode = AssetCategory.normalizeCode(request.code());
        String cleanName = request.name().trim();
        if (categoryRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new ResourceConflictException(
                    "CATEGORY_CODE_EXISTS",
                    "Asset category with code '" + normalizedCode + "' already exists.");
        }
        if (categoryRepository.existsByNameIgnoreCase(cleanName)) {
            throw new ResourceConflictException(
                    "CATEGORY_NAME_EXISTS",
                    "Asset category with name '" + cleanName + "' already exists.");
        }
        try {
            Integer effectiveLimit = request.maxActivePerEmployee() != null
                    ? request.maxActivePerEmployee()
                    : AssetCategory.resolveDefaultMaxActive(normalizedCode, cleanName);
            AssetCategory saved = categoryRepository.saveAndFlush(
                    AssetCategory.create(
                            normalizedCode,
                            cleanName,
                            request.description(),
                            request.categoryType(),
                            effectiveLimit));
            auditPublisher.publish("ASSET_CATEGORY", saved.getId(), "CREATE_ASSET_CATEGORY",
                    Map.of("code", saved.getCode(), "name", saved.getName(), "categoryType", saved.getCategoryType().name()));
            return AssetCategoryResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "CATEGORY_CONFLICT",
                    "Asset category code or name already exists.");
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetCategoryResponse> search(Boolean active, String query, Pageable pageable) {
        return search(active, null, query, pageable);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetCategoryResponse> search(
            Boolean active,
            CategoryType categoryType,
            String query,
            Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<AssetCategory> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (categoryType != null) {
                predicates.add(cb.equal(root.get("categoryType"), categoryType));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("code")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(categoryRepository.findAll(spec, validated)
                .map(AssetCategoryResponse::from));
    }

    @Transactional(readOnly = true)
    public AssetCategoryResponse getById(Long id) {
        return AssetCategoryResponse.from(requireCategory(id));
    }

    @Transactional
    public AssetCategoryResponse update(Long id, UpdateAssetCategoryRequest request) {
        AssetCategory category = requireCategory(id);
        String cleanName = request.name().trim();
        if (!category.getName().equalsIgnoreCase(cleanName)
                && categoryRepository.existsByNameIgnoreCase(cleanName)) {
            throw new ResourceConflictException(
                    "CATEGORY_NAME_EXISTS",
                    "Asset category with name '" + cleanName + "' already exists.");
        }
        boolean updateLimit = Boolean.TRUE.equals(request.clearMaxActiveLimit())
                || request.maxActivePerEmployee() != null;
        Integer nextLimit = Boolean.TRUE.equals(request.clearMaxActiveLimit())
                ? null
                : request.maxActivePerEmployee();
        category.updateMetadata(cleanName, request.description(), request.categoryType(), updateLimit, nextLimit);
        AssetCategory saved = categoryRepository.saveAndFlush(category);
        auditPublisher.publish("ASSET_CATEGORY", saved.getId(), "UPDATE_ASSET_CATEGORY",
                Map.of("code", saved.getCode(), "name", saved.getName(), "categoryType", saved.getCategoryType().name()));
        return AssetCategoryResponse.from(saved);
    }

    @Transactional
    public void deactivate(Long id) {
        AssetCategory category = requireCategory(id);
        category.deactivate();
        categoryRepository.saveAndFlush(category);
        auditPublisher.publish("ASSET_CATEGORY", category.getId(), "DEACTIVATE_ASSET_CATEGORY",
                Map.of("code", category.getCode(), "active", false));
    }

    @Transactional(readOnly = true)
    public AssetCategory requireCategory(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Asset category not found: " + id));
    }
}

