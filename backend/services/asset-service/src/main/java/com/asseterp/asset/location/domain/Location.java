package com.asseterp.asset.location.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.Locale;
import java.util.Objects;

@Entity
@Table(name = "locations")
public class Location extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 50)
    private String code;

    @Column(name = "name", nullable = false, length = 160)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_location_id")
    private Location parentLocation;

    @Column(name = "address", length = 255)
    private String address;

    @Column(name = "description")
    private String description;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    protected Location() {
    }

    public static Location create(String code, String name, Location parentLocation, String address, String description) {
        Location loc = new Location();
        loc.code = Objects.requireNonNull(code, "code").trim().toUpperCase(Locale.ROOT);
        loc.name = Objects.requireNonNull(name, "name").trim();
        loc.parentLocation = parentLocation;
        loc.address = trimToNull(address);
        loc.description = trimToNull(description);
        loc.active = true;
        return loc;
    }

    public void update(String name, Location parentLocation, boolean updateParent, String address, String description) {
        if (name != null && !name.isBlank()) {
            this.name = name.trim();
        }
        if (updateParent) {
            this.parentLocation = parentLocation;
        }
        if (address != null) {
            this.address = trimToNull(address);
        }
        if (description != null) {
            this.description = trimToNull(description);
        }
    }

    public void activate() { this.active = true; }
    public void deactivate() { this.active = false; }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String t = value.trim();
        return t.isEmpty() ? null : t;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public Location getParentLocation() { return parentLocation; }
    public String getAddress() { return address; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
}

