package com.blanketrun.repository;

import com.blanketrun.model.AppNotification;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<AppNotification, String> {}

