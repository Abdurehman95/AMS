package com.asseterp.asset.rbac.persistence;

import com.asseterp.asset.rbac.domain.Permission;
import com.asseterp.asset.rbac.domain.PermissionActionType;
import com.asseterp.asset.rbac.domain.PermissionModule;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PermissionRepository extends JpaRepository<Permission, Long> {

    List<Permission> findAllByOrderByModuleAscCodeAsc();

    List<Permission> findByModuleOrderByCodeAsc(PermissionModule module);

    List<Permission> findByActionTypeOrderByModuleAscCodeAsc(PermissionActionType actionType);

    List<Permission> findByCodeIn(Collection<String> codes);
}

