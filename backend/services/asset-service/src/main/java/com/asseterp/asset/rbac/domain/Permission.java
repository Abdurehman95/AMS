package com.asseterp.asset.rbac.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "permissions")
public class Permission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 80)
    private String code;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "description")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "module", nullable = false, length = 60)
    private PermissionModule module;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_type", nullable = false, length = 20)
    private PermissionActionType actionType;

    @Column(name = "critical", nullable = false)
    private boolean critical;

    @Column(name = "read_only_safe", nullable = false)
    private boolean readOnlySafe;

    protected Permission() {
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

    public PermissionModule getModule() {
        return module;
    }

    public PermissionActionType getActionType() {
        return actionType;
    }

    public boolean isCritical() {
        return critical;
    }

    public boolean isReadOnlySafe() {
        return readOnlySafe;
    }
}

