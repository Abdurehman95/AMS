package com.asseterp.asset.kit.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "onboarding_kits")
public class OnboardingKit extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 50)
    private String code;

    @Column(name = "name", nullable = false, length = 160)
    private String name;

    @Column(name = "description")
    private String description;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "kit", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OnboardingKitItem> items = new ArrayList<>();

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected OnboardingKit() {
    }

    public static OnboardingKit create(String code, String name, String description) {
        OnboardingKit kit = new OnboardingKit();
        kit.code = Objects.requireNonNull(code, "code").trim().toUpperCase(Locale.ROOT);
        kit.name = Objects.requireNonNull(name, "name").trim();
        kit.description = (description == null || description.isBlank()) ? null : description.trim();
        kit.active = true;
        return kit;
    }

    public void update(String name, String description) {
        if (name != null && !name.isBlank()) {
            this.name = name.trim();
        }
        if (description != null) {
            this.description = description.isBlank() ? null : description.trim();
        }
    }

    public void replaceItems(List<OnboardingKitItem> nextItems) {
        this.items.clear();
        for (OnboardingKitItem item : nextItems) {
            this.items.add(item);
        }
    }

    public void setActive(boolean active) { this.active = active; }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
    public List<OnboardingKitItem> getItems() { return items; }
}

