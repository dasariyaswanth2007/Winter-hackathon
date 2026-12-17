package com.blanketrun.repository;

import com.blanketrun.model.QrHandoverRecord;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QrHandoverRepository extends JpaRepository<QrHandoverRecord, String> {}

