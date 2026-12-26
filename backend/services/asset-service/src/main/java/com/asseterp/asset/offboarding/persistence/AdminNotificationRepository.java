package com.asseterp.asset.offboarding.persistence;

import com.asseterp.asset.offboarding.domain.AdminNotification;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminNotificationRepository extends JpaRepository<AdminNotification, Long> {

    boolean existsByTaskIdAndNotificationType(Long taskId, String notificationType);

    List<AdminNotification> findByRecipientRoleOrderByCreatedAtDesc(String recipientRole);

    Optional<AdminNotification> findByTaskIdAndNotificationType(Long taskId, String notificationType);
}

