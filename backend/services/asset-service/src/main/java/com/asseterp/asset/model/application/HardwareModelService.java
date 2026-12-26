package com.asseterp.asset.model.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.kit.persistence.OnboardingKitRepository;
import com.asseterp.asset.model.api.dto.CreateHardwareModelRequest;
import com.asseterp.asset.model.api.dto.HardwareModelResponse;
import com.asseterp.asset.model.api.dto.UpdateHardwareModelRequest;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HardwareModelService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "modelCode", "modelName", "manufacturer", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "modelName");

    private final HardwareModelRepository modelRepository;
    private final AssetCategoryRepository categoryRepository;
    private final AssetRepository assetRepository;
    private final OperationalActivityService activityService;
    private OnboardingKitRepository onboardingKitRepository;

    @Autowired(required = false)
    public void setOnboardingKitRepository(OnboardingKitRepository onboardingKitRepository) {
        this.onboardingKitRepository = onboardingKitRepository;
    }

    public HardwareModelService(
            HardwareModelRepository modelRepository,
            AssetCategoryRepository categoryRepository,
            AssetRepository assetRepository,
            OperationalActivityService activityService) {
        this.modelRepository = modelRepository;
        this.categoryRepository = categoryRepository;
        this.assetRepository = assetRepository;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public PageResponse<HardwareModelResponse> search(String query, Long categoryId, Boolean active, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<HardwareModel> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("modelCode")), pattern),
                        cb.like(cb.lower(root.get("modelName")), pattern),
                        cb.like(cb.lower(root.get("manufacturer")), pattern)));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(modelRepository.findAll(spec, validated)
                .map(m -> HardwareModelResponse.from(m, assetRepository.countByHardwareModelId(m.getId()))));
    }

    @Transactional(readOnly = true)
    public HardwareModelResponse get(Long id) {
        HardwareModel model = require(id);
        return HardwareModelResponse.from(model, assetRepository.countByHardwareModelId(model.getId()));
    }

    @Transactional(readOnly = true)
    public HardwareModel require(Long id) {
        return modelRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hardware model not found: " + id));
    }

    @Transactional
    public HardwareModelResponse create(CreateHardwareModelRequest request) {
        String code = request.modelCode().trim().toUpperCase(Locale.ROOT);
        if (modelRepository.existsByModelCodeIgnoreCase(code)) {
            throw new ResourceConflictException("HARDWARE_MODEL_CODE_EXISTS", "Hardware model code already exists: " + code);
        }
        AssetCategory category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + request.categoryId()));
        validateHardwareCategory(category);
        HardwareModel saved = modelRepository.saveAndFlush(HardwareModel.create(
                code,
                request.modelName(),
                request.manufacturer(),
                category,
                request.productNumber(),
                null,
                null,
                null,
                null,
                request.defaultWarrantyMonths(),
                request.description()));
        activityService.record("CREATE_HARDWARE_MODEL", ActivityScope.ASSET, "HARDWARE_MODEL",
                saved.getId(), saved.getModelCode(), null,
                "Created hardware model " + saved.getModelName() + " (" + saved.getManufacturer() + ")");
        return HardwareModelResponse.from(saved, 0);
    }

    @Transactional
    public HardwareModelResponse update(Long id, UpdateHardwareModelRequest request) {
        HardwareModel model = require(id);
        long linkedCount = assetRepository.countByHardwareModelId(model.getId());
        AssetCategory category = request.categoryId() != null
                ? categoryRepository.findById(request.categoryId())
                        .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + request.categoryId()))
                : null;
        if (category != null) {
            if (linkedCount > 0 && !category.getId().equals(model.getCategory().getId())) {
                throw new ResourceConflictException(
                        "HARDWARE_MODEL_CATEGORY_LOCKED",
                        "Cannot change the category of a hardware model already linked to " + linkedCount + " asset(s).");
            }
            validateHardwareCategory(category);
        }
        model.update(
                request.modelName(),
                request.manufacturer(),
                category,
                request.productNumber(),
                null,
                null,
                null,
                null,
                request.defaultWarrantyMonths(),
                request.description());
        activityService.record("UPDATE_HARDWARE_MODEL", ActivityScope.ASSET, "HARDWARE_MODEL",
                model.getId(), model.getModelCode(), null,
                "Updated hardware model " + model.getModelName());
        return HardwareModelResponse.from(model, linkedCount);
    }

    @Transactional
    public HardwareModelResponse setActive(Long id, boolean active) {
        HardwareModel model = require(id);
        if (active) {
            model.activate();
        } else {
            model.deactivate();
        }
        activityService.record(active ? "ACTIVATE_HARDWARE_MODEL" : "DEACTIVATE_HARDWARE_MODEL",
                ActivityScope.ASSET, "HARDWARE_MODEL", model.getId(), model.getModelCode(), null,
                (active ? "Activated" : "Deactivated") + " hardware model " + model.getModelName());
        return HardwareModelResponse.from(model, assetRepository.countByHardwareModelId(model.getId()));
    }

    @Transactional
    public void delete(Long id) {
        HardwareModel model = require(id);
        long linked = assetRepository.countByHardwareModelId(id);
        if (linked > 0) {
            throw new ResourceConflictException(
                    "HARDWARE_MODEL_REFERENCED",
                    "Cannot delete hardware model referenced by " + linked + " asset(s). Deactivate it instead.");
        }
        if (onboardingKitRepository != null && onboardingKitRepository.existsByItemsHardwareModelId(id)) {
            throw new ResourceConflictException(
                    "HARDWARE_MODEL_REFERENCED_BY_KIT",
                    "Cannot delete hardware model referenced by an onboarding kit template. Deactivate it or update the kit first.");
        }
        modelRepository.delete(model);
        activityService.record("DELETE_HARDWARE_MODEL", ActivityScope.ASSET, "HARDWARE_MODEL",
                id, model.getModelCode(), null,
                "Deleted unreferenced hardware model " + model.getModelName());
    }

    private void validateHardwareCategory(AssetCategory category) {
        if (!category.isActive()) {
            throw new BusinessRuleException("CATEGORY_INACTIVE", HttpStatus.UNPROCESSABLE_ENTITY,
                    "Asset category '" + category.getCode() + "' is inactive.");
        }
        if (category.getCategoryType() == CategoryType.SOFTWARE) {
            throw new BusinessRuleException("HARDWARE_CATEGORY_REQUIRED", HttpStatus.UNPROCESSABLE_ENTITY,
                    "Hardware models must use a HARDWARE category, not SOFTWARE.");
        }
    }
}

