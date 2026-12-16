package com.asseterp.asset.rbac.domain;

import com.asseterp.common.persistence.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

@Entity
@Table(name = "roles")
public class Role extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false, unique = true, length = 80)
    private String name;

    @Column(name = "display_name", nullable = false, length = 120)
    private String displayName;

    @Enumerated(EnumType.STRING)
    @Column(name = "actor_category", nullable = false, length = 40)
    private ActorCategory actorCategory;

    @Column(name = "description")
    private String description;

    @Column(name = "system_role", nullable = false)
    private boolean systemRole = false;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "role_permissions",
            joinColumns = @JoinColumn(name = "role_id"),
            inverseJoinColumns = @JoinColumn(name = "permission_id")
    )
    @OrderBy("module ASC, code ASC")
    private Set<Permission> permissions = new LinkedHashSet<>();

    protected Role() {
    }

    public static Role createCustom(
            String name,
            String displayName,
            ActorCategory actorCategory,
            String description,
            boolean active,
            Collection<Permission> grantedPermissions) {
        Role role = new Role();
        role.name = normalizeName(name);
        role.displayName = displayName != null && !displayName.isBlank()
                ? displayName.trim()
                : role.name;
        role.actorCategory = Objects.requireNonNull(actorCategory, "actorCategory");
        role.description = description != null && !description.isBlank() ? description.trim() : null;
        role.systemRole = false;
        role.active = active;
        role.replacePermissions(grantedPermissions);
        return role;
    }

    public void updateDetails(
            String displayName,
            String description,
            boolean active,
            Collection<Permission> grantedPermissions) {
        if (displayName != null && !displayName.isBlank()) {
            this.displayName = displayName.trim();
        }
        this.description = description != null && !description.isBlank() ? description.trim() : null;
        this.active = active;
        replacePermissions(grantedPermissions);
    }

    public void replacePermissions(Collection<Permission> grantedPermissions) {
        this.permissions.clear();
        if (grantedPermissions != null) {
            this.permissions.addAll(grantedPermissions);
        }
    }

    public static String normalizeName(String rawName) {
        return Objects.requireNonNull(rawName, "role name")
                .trim()
                .replaceAll("[\\s-]+", "_")
                .toUpperCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDisplayName() {
        return displayName;
    }

    public ActorCategory getActorCategory() {
        return actorCategory;
    }

    public String getDescription() {
        return description;
    }

    public boolean isSystemRole() {
        return systemRole;
    }

    public boolean isActive() {
        return active;
    }

    public long getVersion() {
        return version;
    }

    public Set<Permission> getPermissions() {
        return permissions;
    }
}

