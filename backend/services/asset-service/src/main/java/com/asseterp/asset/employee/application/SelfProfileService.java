package com.asseterp.asset.employee.application;

import com.asseterp.asset.asset.application.DocumentStorage;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.employee.api.dto.SelfProfileResponse;
import com.asseterp.asset.employee.api.dto.UpdateSelfProfileRequest;
import com.asseterp.asset.employee.domain.Employee;
import com.asseterp.asset.employee.persistence.EmployeeRepository;
import com.asseterp.asset.rbac.application.AuthorizationService;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.asset.user.domain.UserAccount;
import com.asseterp.asset.user.persistence.UserAccountRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.error.ResourceNotFoundException;
import com.asseterp.common.security.SecuritySubjectUtils;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class SelfProfileService {

    private static final long MAX_AVATAR_BYTES = 5L * 1024L * 1024L;

    private final UserAccountSyncService userAccountSyncService;
    private final UserAccountRepository userAccountRepository;
    private final EmployeeRepository employeeRepository;
    private final DocumentStorage documentStorage;
    private final AuthorizationService authorizationService;
    private final AuditPublisher auditPublisher;

    public SelfProfileService(
            UserAccountSyncService userAccountSyncService,
            UserAccountRepository userAccountRepository,
            EmployeeRepository employeeRepository,
            DocumentStorage documentStorage,
            AuthorizationService authorizationService,
            AuditPublisher auditPublisher) {
        this.userAccountSyncService = userAccountSyncService;
        this.userAccountRepository = userAccountRepository;
        this.employeeRepository = employeeRepository;
        this.documentStorage = documentStorage;
        this.authorizationService = authorizationService;
        this.auditPublisher = auditPublisher;
    }

    @Transactional
    public SelfProfileResponse getMyProfile(Authentication authentication) {
        UserAccount account = syncCallerAccount(authentication);
        Employee linked = employeeRepository.findWithDepartmentByKeycloakUserId(account.getKeycloakUserId())
                .orElse(null);
        return SelfProfileResponse.from(account, linked);
    }

    @Transactional
    public SelfProfileResponse updateMyProfile(
            Authentication authentication,
            UpdateSelfProfileRequest request) {
        UserAccount account = syncCallerAccount(authentication);
        String subject = account.getKeycloakUserId();

        account.syncProfile(null, request.email(), request.fullName());
        if (request.phone() != null) {
            account.updatePhone(request.phone());
        }
        account = userAccountRepository.saveAndFlush(account);

        Employee linked = employeeRepository.findWithDepartmentByKeycloakUserId(subject).orElse(null);
        String cleanCode = request.employeeCode() != null && !request.employeeCode().isBlank()
                ? Employee.normalizeCode(request.employeeCode())
                : null;

        if (cleanCode != null) {
            linked = linkOrUpdateEmployeeCode(authentication, subject, linked, cleanCode, request, account);
        } else if (linked != null) {
            linked.updateSelfProfile(request.fullName(), request.email(), request.phone());
            linked = employeeRepository.saveAndFlush(linked);
        }

        auditPublisher.publish("USER_PROFILE", account.getId(), "UPDATE_SELF_PROFILE",
                Map.of(
                        "keycloakUserId", subject,
                        "employeeLinked", linked != null,
                        "hasPhone", account.getPhone() != null || (linked != null && linked.getPhone() != null)));

        return SelfProfileResponse.from(account, linked);
    }

    @Transactional
    public SelfProfileResponse uploadAvatar(Authentication authentication, MultipartFile file) {
        UserAccount account = syncCallerAccount(authentication);
        String subject = account.getKeycloakUserId();

        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException(
                    "EMPTY_AVATAR",
                    HttpStatus.BAD_REQUEST,
                    "Please select an image file to upload.");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new BusinessRuleException(
                    "AVATAR_TOO_LARGE",
                    HttpStatus.BAD_REQUEST,
                    "Profile picture must be 5 MB or smaller.");
        }

        String declaredType = file.getContentType() != null
                ? file.getContentType().trim().toLowerCase()
                : "";
        if ("image/svg+xml".equals(declaredType)) {
            throw new BusinessRuleException(
                    "UNSUPPORTED_AVATAR_TYPE",
                    HttpStatus.BAD_REQUEST,
                    "SVG files are not allowed for profile pictures. Upload a PNG, JPEG, WebP, or GIF image.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read uploaded image.", ex);
        }
        String detectedType = detectSafeImageContentType(bytes);
        if (detectedType == null) {
            throw new BusinessRuleException(
                    "INVALID_AVATAR_CONTENT",
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file is not a valid raster image (PNG, JPEG, WebP, GIF, BMP, or AVIF).");
        }

        String ext = switch (detectedType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "image/gif" -> ".gif";
            case "image/bmp" -> ".bmp";
            case "image/avif" -> ".avif";
            default -> ".jpg";
        };
        String storageKey = "user-avatars/" + sanitizeKeySegment(subject) + "/" + UUID.randomUUID() + ext;
        DocumentStorage.StoredFile stored = documentStorage.store(storageKey, new ByteArrayInputStream(bytes));

        String previousKey = account.getAvatarStorageKey();
        account.updateAvatar(stored.storageKey(), detectedType, Instant.now());
        account = userAccountRepository.saveAndFlush(account);

        if (previousKey != null && !previousKey.equals(stored.storageKey())) {
            documentStorage.deleteIfExists(previousKey);
        }

        auditPublisher.publish("USER_PROFILE", account.getId(), "UPLOAD_PROFILE_AVATAR",
                Map.of("keycloakUserId", subject, "contentType", detectedType, "sizeBytes", stored.sizeBytes()));

        Employee linked = employeeRepository.findWithDepartmentByKeycloakUserId(subject).orElse(null);
        return SelfProfileResponse.from(account, linked);
    }

    @Transactional
    public SelfProfileResponse removeAvatar(Authentication authentication) {
        UserAccount account = syncCallerAccount(authentication);
        String previousKey = account.getAvatarStorageKey();
        account.clearAvatar();
        account = userAccountRepository.saveAndFlush(account);
        documentStorage.deleteIfExists(previousKey);

        auditPublisher.publish("USER_PROFILE", account.getId(), "REMOVE_PROFILE_AVATAR",
                Map.of("keycloakUserId", account.getKeycloakUserId()));

        Employee linked = employeeRepository.findWithDepartmentByKeycloakUserId(account.getKeycloakUserId())
                .orElse(null);
        return SelfProfileResponse.from(account, linked);
    }

    @Transactional(readOnly = true)
    public LoadedAvatar loadMyAvatar(Authentication authentication) {
        String subject = SecuritySubjectUtils.requireSubject(authentication);
        UserAccount account = userAccountRepository.findByKeycloakUserId(subject)
                .orElseThrow(() -> new ResourceNotFoundException("PROFILE_AVATAR_NOT_FOUND", "No profile avatar uploaded."));
        if (account.getAvatarStorageKey() == null || account.getAvatarStorageKey().isBlank()) {
            throw new ResourceNotFoundException("PROFILE_AVATAR_NOT_FOUND", "No profile avatar uploaded.");
        }
        Resource resource = documentStorage.load(account.getAvatarStorageKey());
        String contentType = account.getAvatarContentType() != null
                ? account.getAvatarContentType()
                : "application/octet-stream";
        return new LoadedAvatar(contentType, resource);
    }

    private UserAccount syncCallerAccount(Authentication authentication) {
        UserAccount synced = userAccountSyncService.syncFromAuthentication(authentication);
        if (synced != null) {
            return synced;
        }
        String subject = SecuritySubjectUtils.requireSubject(authentication);
        return userAccountRepository.findByKeycloakUserId(subject)
                .orElseGet(() -> userAccountRepository.saveAndFlush(
                        UserAccount.create(subject, subject, null, null)));
    }

    private Employee linkOrUpdateEmployeeCode(
            Authentication authentication,
            String subject,
            Employee linked,
            String normalizedCode,
            UpdateSelfProfileRequest request,
            UserAccount account) {
        boolean canManageEmployees = authorizationService.hasPermission(authentication, "EMPLOYEE_MANAGE");
        try {
            if (linked != null) {
                if (!linked.getEmployeeCode().equalsIgnoreCase(normalizedCode)) {
                    employeeRepository.findByEmployeeCodeIgnoreCase(normalizedCode)
                            .filter(other -> !other.getId().equals(linked.getId()))
                            .ifPresent(other -> {
                                throw new ResourceConflictException(
                                        "EMPLOYEE_CODE_EXISTS",
                                        "Employee ID '" + normalizedCode + "' is already assigned to another employee.");
                            });
                    linked.updateEmployeeCode(normalizedCode);
                }
                linked.updateSelfProfile(request.fullName(), request.email(), request.phone());
                return employeeRepository.saveAndFlush(linked);
            }

            Optional<Employee> existingByCode = employeeRepository.findByEmployeeCodeIgnoreCase(normalizedCode);
            if (existingByCode.isPresent()) {
                Employee target = existingByCode.get();
                if (target.getKeycloakUserId() != null && !target.getKeycloakUserId().equals(subject)) {
                    throw new ResourceConflictException(
                            "EMPLOYEE_CODE_EXISTS",
                            "Employee ID '" + normalizedCode + "' is already linked to another user.");
                }
                boolean emailMatches = target.getEmail() != null
                        && account.getEmail() != null
                        && target.getEmail().equalsIgnoreCase(account.getEmail());
                boolean nameMatches = target.getFullName() != null
                        && account.getFullName() != null
                        && target.getFullName().equalsIgnoreCase(account.getFullName());
                if (!canManageEmployees && !emailMatches && !nameMatches) {
                    throw new ResourceConflictException(
                            "EMPLOYEE_CODE_EXISTS",
                            "Employee ID '" + normalizedCode + "' belongs to an existing employee record.");
                }
                target.linkKeycloakUser(subject);
                target.updateSelfProfile(request.fullName(), request.email(), request.phone());
                return employeeRepository.saveAndFlush(target);
            }

            Employee created = Employee.create(
                    normalizedCode,
                    request.fullName(),
                    request.email() != null ? request.email() : account.getEmail(),
                    request.phone() != null ? request.phone() : account.getPhone(),
                    null,
                    null,
                    subject);
            return employeeRepository.saveAndFlush(created);
        } catch (DataIntegrityViolationException ex) {
            throw new ResourceConflictException(
                    "EMPLOYEE_CONFLICT",
                    "Employee ID '" + normalizedCode + "' conflicts with an existing employee record.");
        }
    }

    private static String detectSafeImageContentType(byte[] bytes) {
        if (bytes == null || bytes.length < 3) {
            return null;
        }
        if (bytes.length >= 8
                && bytes[0] == (byte) 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47) {
            return "image/png";
        }
        if (bytes[0] == (byte) 0xFF
                && bytes[1] == (byte) 0xD8
                && bytes[2] == (byte) 0xFF) {
            return "image/jpeg";
        }
        if (bytes.length >= 12
                && bytes[0] == 'R'
                && bytes[1] == 'I'
                && bytes[2] == 'F'
                && bytes[3] == 'F'
                && bytes[8] == 'W'
                && bytes[9] == 'E'
                && bytes[10] == 'B'
                && bytes[11] == 'P') {
            return "image/webp";
        }
        if (bytes.length >= 6) {
            String header6 = new String(bytes, 0, 6, StandardCharsets.US_ASCII);
            if ("GIF87a".equals(header6) || "GIF89a".equals(header6)) {
                return "image/gif";
            }
        }
        if (bytes[0] == 'B' && bytes[1] == 'M') {
            return "image/bmp";
        }
        if (bytes.length >= 12
                && bytes[4] == 'f'
                && bytes[5] == 't'
                && bytes[6] == 'y'
                && bytes[7] == 'p') {
            String brand = new String(bytes, 8, 4, StandardCharsets.US_ASCII);
            if ("avif".equals(brand) || "avis".equals(brand) || "mif1".equals(brand) || "heic".equals(brand)) {
                return "image/avif";
            }
        }
        try {
            BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(bytes));
            if (decoded != null && decoded.getWidth() > 0 && decoded.getHeight() > 0) {
                return "image/png";
            }
        } catch (IOException | RuntimeException ignored) {
            // Fall through to null rejection
        }
        return null;
    }

    private static String sanitizeKeySegment(String raw) {
        return raw.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    public record LoadedAvatar(String contentType, Resource resource) {
    }
}

