package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.asset.domain.Asset;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.domain.AssetStatus;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.api.AssignmentExceptionController;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.CreateAssignmentExceptionRequest;
import com.asseterp.asset.assignment.api.dto.AssignmentPolicyDtos.DecideAssignmentExceptionRequest;
import com.asseterp.asset.assignment.api.dto.CreateAssignmentRequest;
import com.asseterp.asset.assignment.application.AssetAssignmentService;
import com.asseterp.asset.assignment.application.AssignmentPolicyService;
import com.asseterp.asset.assignment.domain.AssetAssignment;
import com.asseterp.asset.assignment.domain.AssignmentExceptionStatus;
import com.asseterp.asset.assignment.domain.AssignmentLimitException;
import com.asseterp.asset.assignment.domain.AssignmentStatus;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.assignment.persistence.AssignmentLimitExceptionRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.department.application.DepartmentService;
import com.asseterp.asset.department.domain.Department;
import com.asseterp.asset.employee.application.CustodianEligibilityValidator;
import com.asseterp.asset.inventory.application.InventoryService;
import com.asseterp.asset.inventory.persistence.InventoryItemRepository;
import com.asseterp.asset.kit.api.dto.OnboardingKitDtos.IssueOnboardingKitRequest;
import com.asseterp.asset.kit.application.OnboardingKitService;
import com.asseterp.asset.kit.domain.OnboardingKit;
import com.asseterp.asset.kit.domain.OnboardingKitIssue;
import com.asseterp.asset.kit.domain.OnboardingKitItem;
import com.asseterp.asset.kit.persistence.OnboardingKitIssueRepository;
import com.asseterp.asset.kit.persistence.OnboardingKitRepository;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import com.asseterp.asset.user.application.UserAccountSyncService;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ForbiddenOperationException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import com.asseterp.common.security.PermissionCodes;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;

class AssignmentPolicyEnforcementTest {

    private final AssetAssignmentRepository assignmentRepository = mock(AssetAssignmentRepository.class);
    private final AssignmentLimitExceptionRepository exceptionRepository = mock(AssignmentLimitExceptionRepository.class);
    private final AssetCategoryRepository categoryRepository = mock(AssetCategoryRepository.class);
    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final DepartmentService departmentService = mock(DepartmentService.class);
    private final UserAccountSyncService userAccountSyncService = mock(UserAccountSyncService.class);
    private final CustodianEligibilityValidator custodianEligibilityValidator = mock(CustodianEligibilityValidator.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);
    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);

    private AssignmentPolicyService policyService;
    private AssetAssignmentService assignmentService;

    private final List<AssetAssignment> store = new ArrayList<>();
    private final Map<Long, Asset> assetsById = new ConcurrentHashMap<>();
    private final Map<Long, AssetCategory> categoriesById = new ConcurrentHashMap<>();
    private final Map<Long, AssignmentLimitException> exceptionsById = new ConcurrentHashMap<>();
    private final AtomicLong idSeq = new AtomicLong(1);
    private final AtomicLong excSeq = new AtomicLong(1);
    private final ReentrantLock serialLock = new ReentrantLock();

    private Department itDept;
    private AssetCategory laptopCat;
    private AssetCategory desktopCat;
    private AssetCategory upsCat;
    private AssetCategory monitorCat;
    private AssetCategory accessoryCat;

    @BeforeEach
    void setUp() {
        store.clear();
        assetsById.clear();
        categoriesById.clear();
        exceptionsById.clear();
        idSeq.set(1);
        excSeq.set(1);

        itDept = Department.create("IT", "Information Technology", null);
        ReflectionTestUtils.setField(itDept, "id", 1L);

        laptopCat = makeCategory(1L, "LAPTOP", "Laptop");
        desktopCat = makeCategory(2L, "DESKTOP", "Desktop Computer");
        upsCat = makeCategory(3L, "UPS", "UPS");
        monitorCat = makeCategory(4L, "MONITOR", "Monitor");
        accessoryCat = makeCategory(5L, "ACCESSORY", "Other Accessories");

        when(departmentService.requireDepartment(1L)).thenReturn(itDept);
        when(userAccountSyncService.findBySubject(anyString())).thenReturn(Optional.empty());
        when(identifierGenerator.nextId(eq("EXC"), anyString()))
                .thenAnswer(inv -> String.format("EXC-%04d", excSeq.getAndIncrement()));
        when(categoryRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(categoriesById.get(inv.getArgument(0))));
        when(assetRepository.findByIdForUpdate(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(assetsById.get(inv.getArgument(0))));
        when(assetRepository.findWithDetailsById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(assetsById.get(inv.getArgument(0))));
        when(assetRepository.saveAndFlush(any(Asset.class))).thenAnswer(inv -> inv.getArgument(0));

        when(assignmentRepository.existsByAssetIdAndStatusIn(anyLong(), anyCollection()))
                .thenAnswer(inv -> {
                    Long aId = inv.getArgument(0);
                    List<?> statuses = List.copyOf(inv.getArgument(1));
                    return store.stream().anyMatch(aa -> aa.getAsset().getId().equals(aId) && statuses.contains(aa.getStatus()));
                });
        when(assignmentRepository.countByCustodianAndCategoryAndStatusIn(anyString(), anyLong(), anyCollection()))
                .thenAnswer(inv -> {
                    String subj = inv.getArgument(0);
                    Long cId = inv.getArgument(1);
                    List<?> statuses = List.copyOf(inv.getArgument(2));
                    return store.stream()
                            .filter(aa -> aa.getCustodianSubjectId().equals(subj))
                            .filter(aa -> statuses.contains(aa.getStatus()))
                            .filter(aa -> aa.getAsset().getCategory() != null && aa.getAsset().getCategory().getId().equals(cId))
                            .count();
                });
        when(assignmentRepository.findWithDetailsById(anyLong()))
                .thenAnswer(inv -> {
                    Long id = inv.getArgument(0);
                    return store.stream().filter(aa -> id.equals(aa.getId())).findFirst();
                });
        when(assignmentRepository.saveAndFlush(any(AssetAssignment.class)))
                .thenAnswer(inv -> {
                    AssetAssignment aa = inv.getArgument(0);
                    if (aa.getId() == null) {
                        ReflectionTestUtils.setField(aa, "id", idSeq.getAndIncrement());
                        store.add(aa);
                    }
                    return aa;
                });

        when(exceptionRepository.findByIdForUpdate(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(exceptionsById.get(inv.getArgument(0))));
        when(exceptionRepository.saveAndFlush(any(AssignmentLimitException.class)))
                .thenAnswer(inv -> {
                    AssignmentLimitException ex = inv.getArgument(0);
                    if (ex.getId() == null) {
                        ReflectionTestUtils.setField(ex, "id", excSeq.get() + 100L);
                    }
                    exceptionsById.put(ex.getId(), ex);
                    return ex;
                });

        policyService = new AssignmentPolicyService(
                assignmentRepository,
                exceptionRepository,
                categoryRepository,
                assetRepository,
                departmentService,
                custodianEligibilityValidator,
                identifierGenerator,
                auditPublisher,
                jdbcTemplate);

        assignmentService = new AssetAssignmentService(
                assignmentRepository,
                assetRepository,
                departmentService,
                userAccountSyncService,
                custodianEligibilityValidator,
                auditPublisher);
        assignmentService.setPolicyService(policyService);
    }

    private AssetCategory makeCategory(Long id, String code, String name) {
        AssetCategory c = AssetCategory.create(code, name, null);
        ReflectionTestUtils.setField(c, "id", id);
        categoriesById.put(id, c);
        return c;
    }

    private Asset makeAsset(Long id, String tag, AssetCategory category) {
        Asset a = Asset.register(tag, tag + " " + category.getName(), null, category, null,
                null, null, null, null, null, null, AssetCondition.GOOD, "Room 101", null);
        ReflectionTestUtils.setField(a, "id", id);
        a.transitionStatus(AssetStatus.AVAILABLE);
        assetsById.put(id, a);
        return a;
    }

    @Test
    void defaultPoliciesMatchRequirements() {
        assertThat(laptopCat.getMaxActivePerEmployee()).isEqualTo(1);
        assertThat(desktopCat.getMaxActivePerEmployee()).isEqualTo(1);
        assertThat(upsCat.getMaxActivePerEmployee()).isEqualTo(1);
        assertThat(monitorCat.getMaxActivePerEmployee()).isNull();
        assertThat(accessoryCat.getMaxActivePerEmployee()).isNull();
    }

    @Test
    void assigningOneLaptopSucceedsAndSecondIsRejected() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);

        var first = assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");
        assertThat(first.status()).isEqualTo(AssignmentStatus.PENDING_CONFIRMATION);

        assertThatThrownBy(() -> assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("maximum allowed is 1");
    }

    @Test
    void assigningOneDesktopAndOneLaptopSucceeds() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-D1", desktopCat);

        var laptop = assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");
        var desktop = assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1");

        assertThat(laptop.assetId()).isEqualTo(1L);
        assertThat(desktop.assetId()).isEqualTo(2L);
    }

    @Test
    void assigningMultipleMonitorsAndAccessoriesSucceeds() {
        makeAsset(1L, "AST-M1", monitorCat);
        makeAsset(2L, "AST-M2", monitorCat);
        makeAsset(3L, "AST-A1", accessoryCat);
        makeAsset(4L, "AST-A2", accessoryCat);

        assertThat(assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1")).isNotNull();
        assertThat(assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1")).isNotNull();
        assertThat(assignmentService.create(new CreateAssignmentRequest(3L, 1L, "emp-1"), "officer-1")).isNotNull();
        assertThat(assignmentService.create(new CreateAssignmentRequest(4L, 1L, "emp-1"), "officer-1")).isNotNull();
    }

    @Test
    void assigningSecondUpsIsRejected() {
        makeAsset(1L, "AST-U1", upsCat);
        makeAsset(2L, "AST-U2", upsCat);

        assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");

        assertThatThrownBy(() -> assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("ups");
    }

    @Test
    void returningLaptopAllowsAssigningAnotherLaptop() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);

        var first = assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");
        assignmentService.endAssignment(first.id(), "Returned to store");

        var second = assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1");
        assertThat(second.assetId()).isEqualTo(2L);
    }

    @Test
    void transferEndingSourceUpdatesLimitsCorrectly() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);

        var first = assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");
        // Transfer completes: emp-1 assignment ENDED, emp-2 assignment ACTIVE
        AssetAssignment sourceAssignment = store.get(0);
        sourceAssignment.end("Transferred via TRF-0001");
        AssetAssignment destAssignment = AssetAssignment.createPending(assetsById.get(1L), itDept, "emp-2", null, "officer-1");
        ReflectionTestUtils.setField(destAssignment, "id", idSeq.getAndIncrement());
        destAssignment.confirmReceipt();
        store.add(destAssignment);

        // emp-1 now has 0 laptops -> can receive AST-L2
        var reIssued = assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1");
        assertThat(reIssued.custodianSubjectId()).isEqualTo("emp-1");

        // emp-2 now has 1 active laptop -> blocked from another laptop
        makeAsset(3L, "AST-L3", laptopCat);
        assertThatThrownBy(() -> assignmentService.create(new CreateAssignmentRequest(3L, 1L, "emp-2"), "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
        assertThat(first.id()).isNotNull();
    }

    @Test
    void unapprovedExceptionCannotBypassLimit() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);
        assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");

        var req = policyService.createException(
                new CreateAssignmentExceptionRequest("emp-1", 1L, 1L, 2L, "Dual OS testing"),
                "officer-1");

        assertThatThrownBy(() -> assignmentService.create(
                new CreateAssignmentRequest(2L, 1L, "emp-1", req.id()), "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("not approved");
    }

    @Test
    void approvedExceptionAllowsAssignmentMarksConsumedAndPreservesDefaultPolicy() {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);
        makeAsset(3L, "AST-L3", laptopCat);
        assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");

        var req = policyService.createException(
                new CreateAssignmentExceptionRequest("emp-1", 1L, 1L, 2L, "Temporary QA lab device"),
                "officer-1");
        var approved = policyService.decideException(
                req.id(), new DecideAssignmentExceptionRequest(true, "Approved for QA"), "manager-1");
        assertThat(approved.status()).isEqualTo(AssignmentExceptionStatus.APPROVED);

        var second = assignmentService.create(
                new CreateAssignmentRequest(2L, 1L, "emp-1", req.id()), "officer-1");
        assertThat(second.assetId()).isEqualTo(2L);
        assertThat(exceptionsById.get(req.id()).getStatus()).isEqualTo(AssignmentExceptionStatus.CONSUMED);
        assertThat(laptopCat.getMaxActivePerEmployee()).isEqualTo(1);

        // Consumed exception cannot be reused
        assertThatThrownBy(() -> assignmentService.create(
                new CreateAssignmentRequest(3L, 1L, "emp-1", req.id()), "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("already been consumed");
    }

    @Test
    void concurrentLaptopAssignmentsCannotExceedLimit() throws Exception {
        makeAsset(1L, "AST-L1", laptopCat);
        makeAsset(2L, "AST-L2", laptopCat);

        // Simulate PostgreSQL advisory lock serialization with an in-memory lock
        AssignmentPolicyService lockingPolicy = new AssignmentPolicyService(
                assignmentRepository,
                exceptionRepository,
                categoryRepository,
                assetRepository,
                departmentService,
                custodianEligibilityValidator,
                identifierGenerator,
                auditPublisher,
                jdbcTemplate) {
            @Override
            public void acquireCustodianCategoryLock(String custodianSubjectId, Long categoryId) {
                serialLock.lock();
            }
        };
        assignmentService.setPolicyService(lockingPolicy);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> task1 = () -> {
                try {
                    assignmentService.create(new CreateAssignmentRequest(1L, 1L, "emp-1"), "officer-1");
                    return true;
                } catch (ResourceConflictException ex) {
                    return false;
                } finally {
                    if (serialLock.isHeldByCurrentThread()) serialLock.unlock();
                }
            };
            Callable<Boolean> task2 = () -> {
                try {
                    assignmentService.create(new CreateAssignmentRequest(2L, 1L, "emp-1"), "officer-1");
                    return true;
                } catch (ResourceConflictException ex) {
                    return false;
                } finally {
                    if (serialLock.isHeldByCurrentThread()) serialLock.unlock();
                }
            };

            List<Future<Boolean>> results = pool.invokeAll(List.of(task1, task2));
            long succeeded = results.stream().filter(f -> {
                try {
                    return f.get();
                } catch (Exception e) {
                    return false;
                }
            }).count();
            assertThat(succeeded).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void unauthorizedAndSelfApprovalGuardsAreEnforced() throws Exception {
        makeAsset(1L, "AST-L1", laptopCat);
        var req = policyService.createException(
                new CreateAssignmentExceptionRequest("emp-1", 1L, 1L, 1L, "Need extra laptop"),
                "manager-self");

        assertThatThrownBy(() -> policyService.decideException(
                req.id(), new DecideAssignmentExceptionRequest(true, "Self ok"), "manager-self"))
                .isInstanceOf(ForbiddenOperationException.class);

        assertThatThrownBy(() -> policyService.decideException(
                req.id(), new DecideAssignmentExceptionRequest(false, "   "), "manager-other"))
                .isInstanceOf(BusinessRuleException.class);

        Method decideMethod = AssignmentExceptionController.class.getMethod(
                "decide", Long.class, DecideAssignmentExceptionRequest.class, Authentication.class);
        PreAuthorize preAuth = decideMethod.getAnnotation(PreAuthorize.class);
        assertThat(preAuth).isNotNull();
        assertThat(preAuth.value()).contains(PermissionCodes.ASSIGNMENT_EXCEPTION_APPROVE);
    }

    @Test
    void onboardingKitEnforcesCategoryLimitsBeforeIssuing() {
        Asset laptop1 = makeAsset(1L, "AST-L1", laptopCat);
        Asset laptop2 = makeAsset(2L, "AST-L2", laptopCat);

        HardwareModel model = HardwareModel.create(
                "MOD-L", "Latitude 5440", "Dell", laptopCat,
                null, null, null, null, null, null, null);
        ReflectionTestUtils.setField(model, "id", 10L);
        ReflectionTestUtils.setField(laptop1, "hardwareModel", model);
        ReflectionTestUtils.setField(laptop2, "hardwareModel", model);

        OnboardingKit kit = OnboardingKit.create("KIT-2L", "Dual Laptop Kit", "Two laptops");
        ReflectionTestUtils.setField(kit, "id", 50L);
        kit.replaceItems(List.of(OnboardingKitItem.forHardwareModel(kit, model, 2, null)));

        OnboardingKitRepository kitRepo = mock(OnboardingKitRepository.class);
        OnboardingKitIssueRepository issueRepo = mock(OnboardingKitIssueRepository.class);
        HardwareModelRepository modelRepo = mock(HardwareModelRepository.class);
        InventoryItemRepository invRepo = mock(InventoryItemRepository.class);
        InventoryService invService = mock(InventoryService.class);
        OperationalActivityService activityService = mock(OperationalActivityService.class);

        when(kitRepo.findWithItemsById(50L)).thenReturn(Optional.of(kit));
        when(assetRepository.findByHardwareModelIdAndStatus(10L, AssetStatus.AVAILABLE))
                .thenReturn(List.of(laptop1, laptop2));
        when(identifierGenerator.nextId(eq("KIT"), anyString())).thenReturn("KIT-0001");
        when(issueRepo.saveAndFlush(any(OnboardingKitIssue.class))).thenAnswer(inv -> inv.getArgument(0));

        OnboardingKitService kitService = new OnboardingKitService(
                kitRepo, issueRepo, modelRepo, invRepo, assetRepository,
                assignmentService, invService, departmentService, activityService, identifierGenerator);
        kitService.setAssignmentPolicyService(policyService);
        kitService.setAssignmentRepository(assignmentRepository);

        Authentication officer = new UsernamePasswordAuthenticationToken(
                "officer-1", "n/a", List.of(new SimpleGrantedAuthority("ROLE_ASSET_OFFICER")));

        // Without exception -> rejected immediately, NO assignments created
        assertThatThrownBy(() -> kitService.issueKit(
                50L, new IssueOnboardingKitRequest("emp-1", 1L, null, null, false, null), officer))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("Cannot issue onboarding kit");
        assertThat(store).isEmpty();
        verify(invService, never()).applyLockedTransaction(any(), any(), any(Integer.class), any(), any(), any(), any(), any());

        // With 1 approved category-wide laptop exception -> succeeds and consumes exception on laptop #2
        var ex = policyService.createException(
                new CreateAssignmentExceptionRequest("emp-1", 1L, 1L, null, "Dual-laptop dev kit"),
                "officer-1");
        policyService.decideException(ex.id(), new DecideAssignmentExceptionRequest(true, "Approved"), "manager-1");

        var issued = kitService.issueKit(
                50L,
                new IssueOnboardingKitRequest("emp-1", 1L, null, null, false, null, List.of(ex.id())),
                officer);
        assertThat(issued.lines()).hasSize(2);
        assertThat(exceptionsById.get(ex.id()).getStatus()).isEqualTo(AssignmentExceptionStatus.CONSUMED);
        assertThat(store).hasSize(2);
    }
}

