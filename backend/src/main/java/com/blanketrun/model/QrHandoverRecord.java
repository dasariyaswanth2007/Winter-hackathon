package com.blanketrun.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "qr_handover_records")
public class QrHandoverRecord {
    @Id
    private String id;

    @Column(name = "qr_code_value", nullable = false)
    private String qrCodeValue;

    @Column(name = "donation_id", nullable = false)
    private String donationId;

    @Column(name = "task_id")
    private String taskId;

    @Column(nullable = false)
    private String stage;

    @Column(name = "scanned_by_id", nullable = false)
    private String scannedById;

    private String notes;

    @Column(name = "scanned_at", nullable = false)
    private Instant scannedAt = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getQrCodeValue() { return qrCodeValue; }
    public void setQrCodeValue(String qrCodeValue) { this.qrCodeValue = qrCodeValue; }
    public String getDonationId() { return donationId; }
    public void setDonationId(String donationId) { this.donationId = donationId; }
    public String getTaskId() { return taskId; }
    public void setTaskId(String taskId) { this.taskId = taskId; }
    public String getStage() { return stage; }
    public void setStage(String stage) { this.stage = stage; }
    public String getScannedById() { return scannedById; }
    public void setScannedById(String scannedById) { this.scannedById = scannedById; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getScannedAt() { return scannedAt; }
    public void setScannedAt(Instant scannedAt) { this.scannedAt = scannedAt; }
}

