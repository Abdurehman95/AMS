package com.asseterp.maintenance.sparepart.application;

import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.maintenance.activity.application.MaintenanceActivityService;
import com.asseterp.maintenance.audit.AuditPublisher;
import com.asseterp.maintenance.material.domain.MaintenanceMaterialUsage;
import com.asseterp.maintenance.material.persistence.MaintenanceMaterialUsageRepository;
import com.asseterp.maintenance.request.application.MaintenanceWorkflowService;
import com.asseterp.maintenance.request.domain.MaintenanceRequest;
import com.asseterp.maintenance.request.persistence.MaintenanceRequestRepository;
import com.asseterp.maintenance.sparepart.domain.SparePart;
import com.asseterp.maintenance.sparepart.domain.SparePartStatus;
import com.asseterp.maintenance.sparepart.persistence.SparePartRepository;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.CreateSparePartDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.MaterialUsageResponse;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.RecordMaterialUsageDto;
import com.asseterp.maintenance.request.api.dto.MaintenanceWorkflowDtos.SparePartResponse;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SparePartService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "partCode", "partName", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "partName").and(Sort.by("id"));

    private final SparePartRepository sparePartRepository;
    private final MaintenanceMaterialUsageRepository materialUsageRepository;
    private final MaintenanceRequestRepository requestRepository;
    private final MaintenanceWorkflowService workflowService;
    private final AuditPublisher auditPublisher;
    private MaintenanceActivityService activityService;

    @Autowired(required = false)
    public void setActivityService(MaintenanceActivityService activityService) {
        this.activityService = activityService;
    }

    public SparePartService(
            SparePartRepository sparePartRepository,
            MaintenanceMaterialUsageRepository materialUsageRepository,
            MaintenanceRequestRepository requestRepository,
            MaintenanceWorkflowService workflowService,
            AuditPublisher auditPublisher) {
        this.sparePartRepository = sparePartRepository;
        this.materialUsageRepository = materialUsageRepository;
        this.requestRepository = requestRepository;
        this.workflowService = workflowService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SparePartResponse createSparePart(CreateSparePartDto dto) {
        String normalizedCode = dto.partCode().trim().toUpperCase(Locale.ROOT);
        if (sparePartRepository.existsByPartCodeIgnoreCase(normalizedCode)) {
            throw new ResourceConflictException(
                    "SPARE_PART_CODE_EXISTS",
                    "Spare part code '" + normalizedCode + "' already exists.");
        }
        try {
            SparePart saved = sparePartRepository.saveAndFlush(SparePart.create(
                    normalizedCode,
                    dto.partName(),
                    dto.description(),
                    dto.unitOfMeasure(),
                    dto.availableQuantity(),
                    dto.minimumQuantity(),
                    dto.unitCost()));
            auditPublisher.publish("SPARE_PART", saved.getId(), "CREATE_SPARE_PART",
                    Map.of("partCode", saved.getPartCode(), "partName", saved.getPartName()));
            return toSparePartResponse(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "SPARE_PART_CODE_EXISTS",
                    "Spare part code '" + normalizedCode + "' already exists.");
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<SparePartResponse> searchSpareParts(
            SparePartStatus status, String query, Boolean lowStockOnly, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        String cleanQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        Specification<SparePart> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (cleanQuery != null) {
                String pattern = "%" + cleanQuery + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("partName")), pattern),
                        cb.like(cb.lower(root.get("partCode")), pattern)));
            }
            if (Boolean.TRUE.equals(lowStockOnly)) {
                predicates.add(cb.isNotNull(root.get("minimumQuantity")));
                predicates.add(cb.lessThanOrEqualTo(root.get("availableQuantity"), root.get("minimumQuantity")));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(sparePartRepository.findAll(spec, validated)
                .map(this::toSparePartResponse));
    }

    @Transactional
    public SparePartResponse updateThreshold(Long partId, BigDecimal minimumQuantity) {
        if (minimumQuantity != null && minimumQuantity.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessRuleException("INVALID_MINIMUM_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Minimum quantity cannot be negative.");
        }
        SparePart part = sparePartRepository.findByIdForUpdate(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + partId));
        part.updateMinimumQuantity(minimumQuantity);
        sparePartRepository.saveAndFlush(part);
        auditPublisher.publish("SPARE_PART", part.getId(), "UPDATE_SPARE_PART_THRESHOLD",
                Map.of("partCode", part.getPartCode(),
                        "minimumQuantity", minimumQuantity != null ? minimumQuantity : "NONE"));
        return toSparePartResponse(part);
    }

    @Transactional
    public SparePartResponse restock(Long partId, BigDecimal quantity) {
        if (quantity == null || quantity.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException("INVALID_RESTOCK_QUANTITY", HttpStatus.BAD_REQUEST,
                    "Restock quantity must be greater than zero.");
        }
        SparePart part = sparePartRepository.findByIdForUpdate(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + partId));
        part.restock(quantity);
        sparePartRepository.saveAndFlush(part);
        auditPublisher.publish("SPARE_PART", part.getId(), "RESTOCK_SPARE_PART",
                Map.of("partCode", part.getPartCode(), "addedQuantity", quantity, "availableQuantity", part.getAvailableQuantity()));
        return toSparePartResponse(part);
    }

    @Transactional(readOnly = true)
    public SparePartResponse getSparePart(Long partId) {
        SparePart part = sparePartRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + partId));
        return toSparePartResponse(part);
    }

    @Transactional
    public MaterialUsageResponse recordUsage(Long requestId, RecordMaterialUsageDto dto, String actorSubjectId) {
        if (dto.quantityUsed() == null || dto.quantityUsed().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException(
                    "INVALID_MATERIAL_QUANTITY",
                    HttpStatus.BAD_REQUEST,
                    "Quantity used must be greater than zero.");
        }

        MaintenanceRequest request = workflowService.requireRequest(requestId);
        workflowService.ensureExecutableForRepair(request);
        workflowService.ensureAssignedTechnician(request, actorSubjectId);

        SparePart part = sparePartRepository.findByIdForUpdate(dto.sparePartId())
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + dto.sparePartId()));

        if (part.getStatus() != SparePartStatus.ACTIVE) {
            throw new BusinessRuleException(
                    "SPARE_PART_INACTIVE",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Spare part '" + part.getPartCode() + "' is inactive.");
        }
        if (part.getAvailableQuantity().compareTo(dto.quantityUsed()) < 0) {
            throw new ResourceConflictException(
                    "INSUFFICIENT_SPARE_PART_STOCK",
                    "Available quantity (" + part.getAvailableQuantity() + ") is less than requested (" + dto.quantityUsed() + ").");
        }

        part.consume(dto.quantityUsed());
        sparePartRepository.saveAndFlush(part);

        BigDecimal unitCost = part.getUnitCost() != null ? part.getUnitCost() : BigDecimal.ZERO;
        MaintenanceMaterialUsage saved = materialUsageRepository.saveAndFlush(
                MaintenanceMaterialUsage.record(request, part, dto.quantityUsed(), unitCost, actorSubjectId));

        request.addMaterialCost(unitCost.multiply(dto.quantityUsed()));
        requestRepository.saveAndFlush(request);

        auditPublisher.publish("MAINTENANCE_MATERIAL_USAGE", saved.getId(), "RECORD_MATERIAL_USAGE",
                Map.of("maintenanceRequestId", requestId,
                        "partCode", part.getPartCode(),
                        "quantityUsed", dto.quantityUsed().toPlainString()));

        if (activityService != null) {
            activityService.record(
                    UUID.randomUUID().toString(),
                    "RECORD_MATERIAL_USAGE",
                    actorSubjectId,
                    "MAINTENANCE_REQUEST",
                    String.valueOf(requestId),
                    request.getRequestReference(),
                    request.getAssetId(),
                    request.getAssignedTechnicianSubjectId(),
                    request.getRequestedBySubjectId(),
                    "Consumed " + dto.quantityUsed().stripTrailingZeros().toPlainString()
                            + " " + part.getUnitOfMeasure() + " of " + part.getPartCode());
            if (part.getMinimumQuantity() != null
                    && part.getAvailableQuantity().compareTo(part.getMinimumQuantity()) <= 0) {
                activityService.record(
                        UUID.randomUUID().toString(),
                        "SPARE_PART_LOW_STOCK",
                        actorSubjectId,
                        "SPARE_PART",
                        String.valueOf(part.getId()),
                        part.getPartCode(),
                        request.getAssetId(),
                        request.getAssignedTechnicianSubjectId(),
                        request.getRequestedBySubjectId(),
                        "Low stock alert: " + part.getPartName() + " (" + part.getPartCode()
                                + ") remaining " + part.getAvailableQuantity().stripTrailingZeros().toPlainString());
            }
        }

        return toMaterialUsageResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MaterialUsageResponse> listForRequest(Long requestId) {
        workflowService.requireRequest(requestId);
        return materialUsageRepository.findByMaintenanceRequestIdOrderByUsedAtDesc(requestId)
                .stream()
                .map(this::toMaterialUsageResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MaterialUsageResponse> historyForAsset(Long assetId) {
        return materialUsageRepository.findHistoryByAssetId(assetId)
                .stream()
                .map(this::toMaterialUsageResponse)
                .toList();
    }

    private SparePartResponse toSparePartResponse(SparePart part) {
        return new SparePartResponse(
                part.getId(),
                part.getPartCode(),
                part.getPartName(),
                part.getDescription(),
                part.getUnitOfMeasure(),
                part.getAvailableQuantity(),
                part.getMinimumQuantity(),
                part.getUnitCost(),
                part.getStatus().name());
    }

    private MaterialUsageResponse toMaterialUsageResponse(MaintenanceMaterialUsage usage) {
        return new MaterialUsageResponse(
                usage.getId(),
                usage.getMaintenanceRequest().getId(),
                usage.getSparePart().getId(),
                usage.getSparePart().getPartCode(),
                usage.getSparePart().getPartName(),
                usage.getSparePart().getUnitOfMeasure(),
                usage.getQuantityUsed(),
                usage.getUnitCostAtUsage(),
                usage.getRecordedBySubjectId(),
                usage.getUsedAt());
    }
}

