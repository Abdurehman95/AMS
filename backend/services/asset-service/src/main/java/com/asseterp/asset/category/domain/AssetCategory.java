package com.asseterp.asset.category.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "asset_categories")
public class AssetCategory extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;

    @Column(name = "name", nullable = false, unique = true, length = 120)
    private String name;

    @Column(name = "description")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "category_type", nullable = false, length = 20)
    private CategoryType categoryType = CategoryType.HARDWARE;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "max_active_per_employee")
    private Integer maxActivePerEmployee;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    protected AssetCategory() {
    }

    public static AssetCategory create(String code, String name, String description) {
        return create(code, name, description, CategoryType.HARDWARE);
    }

    public static AssetCategory create(
            String code,
            String name,
            String description,
            CategoryType categoryType) {
        return create(code, name, description, categoryType, resolveDefaultMaxActive(code, name));
    }

    public static AssetCategory create(
            String code,
            String name,
            String description,
            CategoryType categoryType,
            Integer maxActivePerEmployee) {
        AssetCategory c = new AssetCategory();
        c.code = normalizeCode(code);
        c.name = Objects.requireNonNull(name, "name").trim();
        c.description = description != null ? description.trim() : null;
        c.categoryType = categoryType != null ? categoryType : CategoryType.HARDWARE;
        c.maxActivePerEmployee = maxActivePerEmployee;
        c.active = true;
        return c;
    }

    public static Integer resolveDefaultMaxActive(String code, String name) {
        String normCode = code != null ? code.trim().toUpperCase(Locale.ROOT) : "";
        String normName = name != null ? name.trim().toUpperCase(Locale.ROOT) : "";
        if (normCode.equals("DESKTOP")
                || normCode.equals("DESKTOP_PC")
                || normCode.equals("LAPTOP")
                || normCode.equals("NOTEBOOK")
                || normCode.equals("UPS")
                || normName.contains("DESKTOP")
                || normName.contains("LAPTOP")
                || normName.equals("UPS")
                || normName.contains("UNINTERRUPTIBLE POWER")) {
            return 1;
        }
        return null;
    }

    public void updateMetadata(String name, String description) {
        updateMetadata(name, description, this.categoryType, false, this.maxActivePerEmployee);
    }

    public void updateMetadata(String name, String description, CategoryType categoryType) {
        updateMetadata(name, description, categoryType, false, this.maxActivePerEmployee);
    }

    public void updateMetadata(
            String name,
            String description,
            CategoryType categoryType,
            boolean updateMaxActiveLimit,
            Integer maxActivePerEmployee) {
        this.name = Objects.requireNonNull(name, "name").trim();
        this.description = description != null ? description.trim() : null;
        if (categoryType != null) {
            this.categoryType = categoryType;
        }
        if (updateMaxActiveLimit) {
            this.maxActivePerEmployee = maxActivePerEmployee;
        }
    }

    public void deactivate() {
        this.active = false;
    }

    public void activate() {
        this.active = true;
    }

    public static String normalizeCode(String code) {
        return Objects.requireNonNull(code, "code").trim().toUpperCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public CategoryType getCategoryType() {
        return categoryType;
    }

    public boolean isActive() {
        return active;
    }

    public Integer getMaxActivePerEmployee() {
        return maxActivePerEmployee;
    }

    public long getVersion() {
        return version;
    }
}

