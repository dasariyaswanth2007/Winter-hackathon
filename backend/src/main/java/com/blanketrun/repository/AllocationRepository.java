package com.blanketrun.repository;

import com.blanketrun.model.Allocation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AllocationRepository extends JpaRepository<Allocation, String> {}

