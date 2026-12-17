package com.blanketrun.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "allocations")
public class Allocation {
    @Id
    private String id;

    @Column(name = "request_id", nullable = false)
    private String requestId;

    @Column(name = "donation_id", nullable = false)
    private String donationId;

    @Column(name = "quantity_allocated", nullable = false)
    private int quantityAllocated;

    @Column(nullable = false)
    private String status;

    private String reason;

    @Column(name = "allocated_by", nullable = false)
    private String allocatedBy;

    @Column(name = "allocated_at", nullable = false)
    private Instant allocatedAt = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getDonationId() { return donationId; }
    public void setDonationId(String donationId) { this.donationId = donationId; }
    public int getQuantityAllocated() { return quantityAllocated; }
    public void setQuantityAllocated(int quantityAllocated) { this.quantityAllocated = quantityAllocated; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getAllocatedBy() { return allocatedBy; }
    public void setAllocatedBy(String allocatedBy) { this.allocatedBy = allocatedBy; }
    public Instant getAllocatedAt() { return allocatedAt; }
    public void setAllocatedAt(Instant allocatedAt) { this.allocatedAt = allocatedAt; }
}

