package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.asseterp.asset.audit.AuditPublisher;
import com.asseterp.asset.receiving.api.dto.CreateReceivingRecordRequest;
import com.asseterp.asset.receiving.api.dto.QualifyReceivedItemRequest;
import com.asseterp.asset.receiving.application.ReceivingService;
import com.asseterp.asset.receiving.domain.QualificationStatus;
import com.asseterp.asset.receiving.domain.ReceivedItem;
import com.asseterp.asset.receiving.domain.ReceivingRecord;
import com.asseterp.asset.receiving.domain.ReceivingType;
import com.asseterp.asset.receiving.persistence.ReceivedItemRepository;
import com.asseterp.asset.receiving.persistence.ReceivingRecordRepository;
import com.asseterp.common.error.ResourceConflictException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ReceivingServiceTest {

    private final ReceivingRecordRepository recordRepository = mock(ReceivingRecordRepository.class);
    private final ReceivedItemRepository itemRepository = mock(ReceivedItemRepository.class);
    private final AuditPublisher auditPublisher = mock(AuditPublisher.class);
    private final ReceivingService service = new ReceivingService(recordRepository, itemRepository, auditPublisher);

    @Test
    void rejectsDuplicateReceiptReference() {
        when(recordRepository.existsByReceivingReferenceIgnoreCase("REC-1")).thenReturn(true);

        var request = new CreateReceivingRecordRequest(
                "rec-1", ReceivingType.PURCHASE, "PO-1", LocalDate.now(), "Vendor", null, List.of());

        assertThatThrownBy(() -> service.createRecord(request, "store-1"))
                .isInstanceOf(ResourceConflictException.class);
    }

    @Test
    void rejectsQualificationBeforeVerification() {
        ReceivingRecord rr = ReceivingRecord.create(
                "REC-1", ReceivingType.PURCHASE, null, LocalDate.now(), null, null, "store-1");
        ReceivedItem item = ReceivedItem.create(rr, "Laptop", null, 1, null);
        when(itemRepository.findWithRecordById(10L)).thenReturn(Optional.of(item));

        assertThatThrownBy(() -> service.qualifyItem(
                10L, new QualifyReceivedItemRequest(QualificationStatus.FIXED_ASSET, "ok"), "officer-1"))
                .isInstanceOf(ResourceConflictException.class);
    }
}

