package com.asseterp.asset.software.application;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.application.AssetCategoryService;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.software.api.dto.SoftwareProductRequest;
import com.asseterp.asset.software.api.dto.SoftwareProductResponse;
import com.asseterp.asset.software.domain.SoftwareProduct;
import com.asseterp.asset.software.persistence.SoftwareProductRepository;
import com.asseterp.common.error.BusinessRuleException;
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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SoftwareProductService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "productCode", "name", "publisher", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name").and(Sort.by("id"));

    private final SoftwareProductRepository productRepository;
    private final AssetCategoryService categoryService;
    private final AuditPublisher auditPublisher;

    public SoftwareProductService(
            SoftwareProductRepository productRepository,
            AssetCategoryService categoryService,
            AuditPublisher auditPublisher) {
        this.productRepository = productRepository;
        this.categoryService = categoryService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SoftwareProductResponse create(SoftwareProductRequest request) {
        String code = SoftwareProduct.normalizeCode(request.productCode());
        if (productRepository.existsByProductCodeIgnoreCase(code)) {
            throw new ResourceConflictException(
                    "SOFTWARE_PRODUCT_CODE_EXISTS",
                    "Software product with code '" + code + "' already exists.");
        }
        AssetCategory category = resolveSoftwareCategory(request.categoryId());
        boolean licenseRequired = request.licenseRequired() == null || request.licenseRequired();
        try {
            SoftwareProduct saved = productRepository.saveAndFlush(SoftwareProduct.create(
                    code,
                    request.name(),
                    request.publisher(),
                    request.versionFamily(),
                    category,
                    licenseRequired,
                    request.description()));
            auditPublisher.publish("SOFTWARE_PRODUCT", saved.getId(), "CREATE_SOFTWARE_PRODUCT",
                    Map.of("productCode", saved.getProductCode(), "name", saved.getName(), "publisher", saved.getPublisher()));
            return SoftwareProductResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "SOFTWARE_PRODUCT_CODE_EXISTS",
                    "Software product with code '" + code + "' already exists.");
        }
    }

    @Transactional
    public SoftwareProductResponse update(Long id, SoftwareProductRequest request) {
        SoftwareProduct product = requireProduct(id);
        AssetCategory category = request.categoryId() != null ? resolveSoftwareCategory(request.categoryId()) : null;
        product.update(
                request.name(),
                request.publisher(),
                request.versionFamily(),
                category,
                request.licenseRequired(),
                request.description(),
                request.active());
        SoftwareProduct saved = productRepository.saveAndFlush(product);
        auditPublisher.publish("SOFTWARE_PRODUCT", saved.getId(), "UPDATE_SOFTWARE_PRODUCT",
                Map.of("productCode", saved.getProductCode(), "name", saved.getName(), "active", saved.isActive()));
        return SoftwareProductResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<SoftwareProductResponse> search(Boolean active, String query, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<SoftwareProduct> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("productCode")), pattern),
                        cb.like(cb.lower(root.get("publisher")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(productRepository.findAll(spec, validated).map(SoftwareProductResponse::from));
    }

    @Transactional(readOnly = true)
    public SoftwareProductResponse getById(Long id) {
        return SoftwareProductResponse.from(requireProduct(id));
    }

    @Transactional(readOnly = true)
    public SoftwareProduct requireProduct(Long id) {
        return productRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Software product not found: " + id));
    }

    private AssetCategory resolveSoftwareCategory(Long categoryId) {
        if (categoryId == null) {
            return null;
        }
        AssetCategory category = categoryService.requireCategory(categoryId);
        if (!category.isActive()) {
            throw new BusinessRuleException(
                    "CATEGORY_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Category '" + category.getCode() + "' is inactive.");
        }
        if (category.getCategoryType() != CategoryType.SOFTWARE) {
            throw new BusinessRuleException(
                    "SOFTWARE_CATEGORY_REQUIRED",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Software products must reference a SOFTWARE category.");
        }
        return category;
    }
}

