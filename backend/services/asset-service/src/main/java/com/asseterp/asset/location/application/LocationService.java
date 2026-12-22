package com.asseterp.asset.location.application;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.activity.domain.ActivityScope;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.location.api.dto.LocationDtos.AssetLocationHistoryResponse;
import com.asseterp.asset.location.api.dto.LocationDtos.CreateLocationRequest;
import com.asseterp.asset.location.api.dto.LocationDtos.LocationResponse;
import com.asseterp.asset.location.api.dto.LocationDtos.MoveAssetLocationRequest;
import com.asseterp.asset.location.api.dto.LocationDtos.UpdateLocationRequest;
import com.asseterp.asset.location.domain.AssetLocationHistory;
import com.asseterp.asset.location.domain.Location;
import com.asseterp.asset.location.persistence.AssetLocationHistoryRepository;
import com.asseterp.asset.location.persistence.LocationRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.pagination.PageResponse;
import com.asseterp.common.pagination.PageableValidator;
import com.asseterp.common.security.SecuritySubjectUtils;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LocationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "code", "name", "createdAt");
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "name");

    private final LocationRepository locationRepository;
    private final AssetLocationHistoryRepository historyRepository;
    private final AssetRepository assetRepository;
    private final OperationalActivityService activityService;

    public LocationService(
            LocationRepository locationRepository,
            AssetLocationHistoryRepository historyRepository,
            AssetRepository assetRepository,
            OperationalActivityService activityService) {
        this.locationRepository = locationRepository;
        this.historyRepository = historyRepository;
        this.assetRepository = assetRepository;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public PageResponse<LocationResponse> search(String query, Boolean active, Pageable pageable) {
        Pageable validated = PageableValidator.validate(pageable, ALLOWED_SORT_FIELDS, DEFAULT_SORT);
        Specification<Location> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("code")), pattern),
                        cb.like(cb.lower(root.get("name")), pattern)));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return PageResponse.from(locationRepository.findAll(spec, validated).map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public LocationResponse get(Long id) {
        return toResponse(require(id));
    }

    @Transactional(readOnly = true)
    public Location require(Long id) {
        return locationRepository.findWithParentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Location not found: " + id));
    }

    @Transactional
    public LocationResponse create(CreateLocationRequest request) {
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (locationRepository.existsByCodeIgnoreCase(code)) {
            throw new ResourceConflictException("LOCATION_CODE_EXISTS", "Location code already exists: " + code);
        }
        Location parent = request.parentLocationId() != null ? require(request.parentLocationId()) : null;
        Location saved = locationRepository.saveAndFlush(
                Location.create(code, request.name(), parent, request.address(), request.description()));
        activityService.record("CREATE_LOCATION", ActivityScope.ADMIN, "LOCATION",
                saved.getId(), saved.getCode(), null,
                "Created location " + saved.getName());
        return toResponse(saved);
    }

    @Transactional
    public LocationResponse update(Long id, UpdateLocationRequest request) {
        Location location = require(id);
        boolean updateParent = Boolean.TRUE.equals(request.clearParentLocation()) || request.parentLocationId() != null;
        Location parent = null;
        if (request.parentLocationId() != null) {
            if (request.parentLocationId().equals(id)) {
                throw new BusinessRuleException("INVALID_PARENT_LOCATION", HttpStatus.BAD_REQUEST,
                        "A location cannot be its own parent.");
            }
            parent = require(request.parentLocationId());
        }
        location.update(request.name(), parent, updateParent, request.address(), request.description());
        activityService.record("UPDATE_LOCATION", ActivityScope.ADMIN, "LOCATION",
                location.getId(), location.getCode(), null,
                "Updated location " + location.getName());
        return toResponse(location);
    }

    @Transactional
    public LocationResponse setActive(Long id, boolean active) {
        Location location = require(id);
        if (active) {
            location.activate();
        } else {
            location.deactivate();
        }
        activityService.record(active ? "ACTIVATE_LOCATION" : "DEACTIVATE_LOCATION",
                ActivityScope.ADMIN, "LOCATION", location.getId(), location.getCode(), null,
                (active ? "Activated" : "Deactivated") + " location " + location.getName());
        return toResponse(location);
    }

    @Transactional
    public void delete(Long id) {
        Location location = require(id);
        long assetCount = assetRepository.countByLocationEntityId(id);
        if (assetCount > 0) {
            throw new ResourceConflictException("LOCATION_REFERENCED",
                    "Cannot delete location referenced by " + assetCount + " asset(s). Deactivate it instead.");
        }
        if (locationRepository.existsByParentLocationId(id)) {
            throw new ResourceConflictException("LOCATION_HAS_CHILDREN",
                    "Cannot delete location with child locations. Reassign or deactivate instead.");
        }
        locationRepository.delete(location);
        activityService.record("DELETE_LOCATION", ActivityScope.ADMIN, "LOCATION",
                id, location.getCode(), null,
                "Deleted unreferenced location " + location.getName());
    }

    @Transactional
    public AssetLocationHistoryResponse moveAsset(Long assetId, MoveAssetLocationRequest request, Authentication auth) {
        Asset asset = assetRepository.findWithDetailsById(assetId)
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + assetId));
        Location destination = require(request.locationId());
        if (!destination.isActive()) {
            throw new BusinessRuleException("LOCATION_INACTIVE", HttpStatus.CONFLICT,
                    "Assets cannot be moved to an inactive location.");
        }
        Location previous = asset.getLocationEntity();
        String previousName = previous != null ? previous.getName() : asset.getLocation();
        asset.applyStructuredLocation(destination);
        String actor = SecuritySubjectUtils.requireSubject(auth);
        AssetLocationHistory history = historyRepository.saveAndFlush(AssetLocationHistory.create(
                asset, previous, previousName, destination, destination.getName(),
                request.reason(), actor, request.transferRequestId()));
        activityService.record("MOVE_ASSET_LOCATION", ActivityScope.ASSET, "ASSET",
                asset.getId(), asset.getAssetTag(), null,
                "Moved " + asset.getAssetTag() + " from "
                        + (previousName != null ? previousName : "unassigned")
                        + " to " + destination.getName());
        return toHistoryResponse(history);
    }

    @Transactional(readOnly = true)
    public PageResponse<AssetLocationHistoryResponse> getAssetLocationHistory(Long assetId, Pageable pageable) {
        if (!assetRepository.existsById(assetId)) {
            throw new ResourceNotFoundException("Asset not found: " + assetId);
        }
        return PageResponse.from(
                historyRepository.findByAssetIdOrderByEffectiveDateDescIdDesc(assetId, pageable)
                        .map(this::toHistoryResponse));
    }

    private LocationResponse toResponse(Location l) {
        return new LocationResponse(
                l.getId(),
                l.getCode(),
                l.getName(),
                l.getParentLocation() != null ? l.getParentLocation().getId() : null,
                l.getParentLocation() != null ? l.getParentLocation().getName() : null,
                l.getAddress(),
                l.getDescription(),
                l.isActive(),
                assetRepository.countByLocationEntityId(l.getId()),
                l.getCreatedAt(),
                l.getUpdatedAt());
    }

    private AssetLocationHistoryResponse toHistoryResponse(AssetLocationHistory h) {
        return new AssetLocationHistoryResponse(
                h.getId(),
                h.getAsset().getId(),
                h.getPreviousLocation() != null ? h.getPreviousLocation().getId() : null,
                h.getPreviousLocationName(),
                h.getNewLocation() != null ? h.getNewLocation().getId() : null,
                h.getNewLocationName(),
                h.getReason(),
                h.getEffectiveDate(),
                h.getMovedBySubjectId(),
                h.getTransferRequestId());
    }
}

