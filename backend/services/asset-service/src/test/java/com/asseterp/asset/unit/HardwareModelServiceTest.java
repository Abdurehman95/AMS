package com.asseterp.asset.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.asseterp.asset.activity.application.OperationalActivityService;
import com.asseterp.asset.asset.persistence.AssetRepository;
import com.asseterp.asset.category.domain.AssetCategory;
import com.asseterp.asset.category.domain.CategoryType;
import com.asseterp.asset.category.persistence.AssetCategoryRepository;
import com.asseterp.asset.model.api.dto.CreateHardwareModelRequest;
import com.asseterp.asset.model.api.dto.HardwareModelResponse;
import com.asseterp.asset.model.api.dto.UpdateHardwareModelRequest;
import com.asseterp.asset.model.application.HardwareModelService;
import com.asseterp.asset.model.domain.HardwareModel;
import com.asseterp.asset.model.persistence.HardwareModelRepository;
import com.asseterp.common.error.ResourceConflictException;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class HardwareModelServiceTest {

    private final HardwareModelRepository modelRepository = mock(HardwareModelRepository.class);
    private final AssetCategoryRepository categoryRepository = mock(AssetCategoryRepository.class);
    private final AssetRepository assetRepository = mock(AssetRepository.class);
    private final OperationalActivityService activityService = mock(OperationalActivityService.class);

    private final HardwareModelService service = new HardwareModelService(
            modelRepository,
            categoryRepository,
            assetRepository,
            activityService);

    @Test
    void createsHardwareModelWithoutDeviceLevelSpecifications() {
        AssetCategory laptop = AssetCategory.create("LAPTOP", "Laptop", null, CategoryType.HARDWARE);
        ReflectionTestUtils.setField(laptop, "id", 1L);
        when(modelRepository.existsByModelCodeIgnoreCase("DELL-LAT-5440")).thenReturn(false);
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(laptop));
        when(modelRepository.saveAndFlush(any(HardwareModel.class))).thenAnswer(inv -> {
            HardwareModel m = inv.getArgument(0);
            ReflectionTestUtils.setField(m, "id", 10L);
            return m;
        });

        HardwareModelResponse created = service.create(new CreateHardwareModelRequest(
                "dell-lat-5440", "Latitude 5440", "Dell", 1L, "P5440", 12, "Business laptop"));

        assertThat(created.modelCode()).isEqualTo("DELL-LAT-5440");
        assertThat(created.modelName()).isEqualTo("Latitude 5440");
        assertThat(created.defaultWarrantyMonths()).isEqualTo(12);
        assertThat(created.linkedAssetCount()).isZero();
    }

    @Test
    void blocksChangingCategoryWhenAssetsAreLinkedToModel() {
        AssetCategory laptop = AssetCategory.create("LAPTOP", "Laptop", null, CategoryType.HARDWARE);
        AssetCategory desktop = AssetCategory.create("DESKTOP", "Desktop", null, CategoryType.HARDWARE);
        ReflectionTestUtils.setField(laptop, "id", 1L);
        ReflectionTestUtils.setField(desktop, "id", 2L);

        HardwareModel existing = HardwareModel.create(
                "DELL-LAT-5440", "Latitude 5440", "Dell", laptop, null, null, null, null, null, 12, null);
        ReflectionTestUtils.setField(existing, "id", 10L);
        when(modelRepository.findWithCategoryById(10L)).thenReturn(Optional.of(existing));
        when(categoryRepository.findById(2L)).thenReturn(Optional.of(desktop));
        when(assetRepository.countByHardwareModelId(10L)).thenReturn(3L);

        assertThatThrownBy(() -> service.update(10L, new UpdateHardwareModelRequest(
                "Latitude 5440", "Dell", 2L, null, 12, null)))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("Cannot change the category");
    }

    @Test
    void blocksDeletingModelLinkedToRegisteredAssets() {
        AssetCategory laptop = AssetCategory.create("LAPTOP", "Laptop", null, CategoryType.HARDWARE);
        ReflectionTestUtils.setField(laptop, "id", 1L);
        HardwareModel existing = HardwareModel.create(
                "DELL-LAT-5440", "Latitude 5440", "Dell", laptop, null, null, null, null, null, 12, null);
        ReflectionTestUtils.setField(existing, "id", 10L);
        when(modelRepository.findWithCategoryById(10L)).thenReturn(Optional.of(existing));
        when(assetRepository.countByHardwareModelId(10L)).thenReturn(2L);

        assertThatThrownBy(() -> service.delete(10L))
                .isInstanceOf(ResourceConflictException.class)
                .hasMessageContaining("Deactivate it instead");
        verify(modelRepository, never()).delete(any(HardwareModel.class));
    }
}
