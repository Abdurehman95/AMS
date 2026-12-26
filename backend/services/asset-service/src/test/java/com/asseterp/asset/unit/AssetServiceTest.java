package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.asset.asset.api.dto.RegisterAssetBatchRequest;
import com.asseterp.asset.asset.api.dto.RegisterAssetRequest;
import com.asseterp.asset.asset.application.AssetService;
import com.asseterp.asset.asset.domain.AssetCondition;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.assignment.persistence.AssetAssignmentRepository;
import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.category.application.AssetCategoryService;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.condition.persistence.AssetConditionHistoryRepository;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingType;
import com.asseterp.asset.receiving.domain.VerificationStatus;
import com.asseterp.asset.receiving.persistence.ReceivedItemRepository;
import com.asseterp.common.error.BusinessRuleException;
import com.asseterp.common.error.ResourceConflictException;
import com.asseterp.common.identifier.BusinessIdentifierGenerator;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AssetServiceTest {

    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final ReceivedItemRepository receivedItemRepository = mock(ReceivedItemRepository.class);
    private final ReceivingService receivingService = mock(ReceivingService.class);
    private final AssetCategoryService categoryService = mock(AssetCategoryService.class);
    private final AssetAssignmentRepository assignmentRepository = mock(AssetAssignmentRepository.class);
    private final AssetConditionHistoryRepository conditionHistoryRepository = mock(AssetConditionHistoryRepository.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);
    private final BusinessIdentifierGenerator identifierGenerator = mock(BusinessIdentifierGenerator.class);

    private final AssetService assetService = new AssetService(
            assetRepository,
            receivedItemRepository,
            receivingService,
            categoryService,
            assignmentRepository,
            conditionHistoryRepository,
            auditPublisher,
            identifierGenerator);

    @Test
    void rejectsRegistrationOfNonFixedAssetItem() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-1", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Paper", null, 10, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.INVENTORY_ITEM, "consumable", "officer-1");
        when(receivingService.requireReceivedItem(1L)).thenReturn(item);

        var request = new RegisterAssetRequest(
                1L, "Paper", null, 2L, null, null, null,
                LocalDate.now(), null, "USD", AssetCondition.NEW, null, null);

        assertThatThrownBy(() -> assetService.register(request, "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void rejectsRegistrationIntoInactiveCategory() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-1", ReceivingType.DONATION, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Server", null, 1, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.FIXED_ASSET, "ok", "officer-1");
        when(receivingService.requireReceivedItem(1L)).thenReturn(item);

        AssetCategory inactiveCategory = AssetCategory.create("OLD", "Old", null);
        inactiveCategory.deactivate();
        when(categoryService.requireCategory(2L)).thenReturn(inactiveCategory);

        var request = new RegisterAssetRequest(
                1L, "Server", null, 2L, null, null, null,
                LocalDate.now(), null, "USD", AssetCondition.GOOD, null, null);

        assertThatThrownBy(() -> assetService.register(request, "officer-1"))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void rejectsDuplicateSerialNumberWhenGeneratingAssetTag() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-1", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Server", null, 1, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.FIXED_ASSET, "ok", "officer-1");
        when(receivingService.requireReceivedItem(1L)).thenReturn(item);
        when(categoryService.requireCategory(2L)).thenReturn(AssetCategory.create("IT", "IT", null));
        when(identifierGenerator.nextId("AST", "seq_asset_tag")).thenReturn("AST-0001");
        when(assetRepository.existsBySerialNumberIgnoreCase("SN-DUP")).thenReturn(true);

        var request = new RegisterAssetRequest(
                1L, "Server", null, 2L, "SN-DUP", null, null,
                LocalDate.now(), null, "USD", AssetCondition.GOOD, null, null);

        assertThatThrownBy(() -> assetService.register(request, "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void rejectsRegistrationWhenAllVerifiedUnitsAreAlreadyRegistered() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-1", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Dell Laptop", null, 3, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.FIXED_ASSET, "ok", "officer-1");
        when(receivedItemRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(item));
        when(receivingService.requireReceivedItem(1L)).thenReturn(item);
        when(assetRepository.countByReceivedItemId(item.getId())).thenReturn(3L);

        var request = new RegisterAssetRequest(
                1L, "Dell Laptop", null, 2L, "SN004", "Latitude 5440", "Dell",
                LocalDate.now(), null, "USD", AssetCondition.NEW, null, null);

        assertThatThrownBy(() -> assetService.register(request, "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("already been fully registered");
    }

    @Test
    void rejectsBatchRegistrationExceedingRemainingQuantity() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-2", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Dell Latitude", null, 2, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.FIXED_ASSET, "ok", "officer-1");
        when(receivedItemRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(item));
        when(assetRepository.countByReceivedItemId(item.getId())).thenReturn(1L);

        var entry = new RegisterAssetBatchRequest.DeviceEntry(
                "Laptop", null, "SN-1", LocalDate.now(), null, "ETB", AssetCondition.NEW,
                null, null, null, null, null, "Core i5", "8 GB", "256 GB", "Windows 11",
                null, null, null, null);
        var batch = new RegisterAssetBatchRequest(2L, 10L, 1L, List.of(entry, entry));

        assertThatThrownBy(() -> assetService.registerBatch(batch, "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("exceeds the remaining quantity");
    }

    @Test
    void rejectsBatchRegistrationWithDuplicateSerialNumbers() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-3", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Dell Latitude", null, 3, null);
        item.verify(VerificationStatus.VERIFIED, "ok", "store-1");
        item.qualify(QualificationStatus.FIXED_ASSET, "ok", "officer-1");
        when(receivedItemRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(item));
        when(assetRepository.countByReceivedItemId(item.getId())).thenReturn(0L);

        var d1 = new RegisterAssetBatchRequest.DeviceEntry(
                "Laptop 1", null, "SN-SAME", LocalDate.now(), null, "ETB", AssetCondition.NEW,
                null, null, null, null, null, "Core i5", "8 GB", "256 GB", "Windows 11",
                null, null, null, null);
        var d2 = new RegisterAssetBatchRequest.DeviceEntry(
                "Laptop 2", null, "sn-same", LocalDate.now(), null, "ETB", AssetCondition.NEW,
                null, null, null, null, null, "Core i7", "16 GB", "512 GB", "Windows 11",
                null, null, null, null);
        var batch = new RegisterAssetBatchRequest(3L, 10L, 1L, List.of(d1, d2));

        assertThatThrownBy(() -> assetService.registerBatch(batch, "officer-1"))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("Serial number already exists");
    }
}

