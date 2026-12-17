package com.blanketrun.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "organisations")
public class Organisation {
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String type;

    @Column(nullable = false)
    private String address;

    @Column(name = "public_area_label", nullable = false)
    private String publicAreaLabel;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false)
    private double latitude;

    @Column(nullable = false)
    private double longitude;

    @Column(name = "contact_name", nullable = false)
    private String contactName;

    @Column(name = "contact_email", nullable = false)
    private String contactEmail;

    @Column(name = "contact_phone")
    private String contactPhone;

    @Column(name = "capacity_or_stock_target", nullable = false)
    private int capacityOrStockTarget = 100;

    @Column(name = "current_shelter_stock")
    private Integer currentShelterStock = 0;

    @Column(name = "verified_beneficiaries_assisted")
    private Integer verifiedBeneficiariesAssisted = 0;

    @Column(name = "is_private_address", nullable = false)
    private boolean isPrivateAddress = false;

    @Column(name = "approval_status", nullable = false)
    private String approvalStatus = "PENDING";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getPublicAreaLabel() { return publicAreaLabel; }
    public void setPublicAreaLabel(String publicAreaLabel) { this.publicAreaLabel = publicAreaLabel; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }
    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }
    public String getContactName() { return contactName; }
    public void setContactName(String contactName) { this.contactName = contactName; }
    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }
    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }
    public int getCapacityOrStockTarget() { return capacityOrStockTarget; }
    public void setCapacityOrStockTarget(int capacityOrStockTarget) { this.capacityOrStockTarget = capacityOrStockTarget; }
    public Integer getCurrentShelterStock() { return currentShelterStock; }
    public void setCurrentShelterStock(Integer currentShelterStock) { this.currentShelterStock = currentShelterStock; }
    public Integer getVerifiedBeneficiariesAssisted() { return verifiedBeneficiariesAssisted; }
    public void setVerifiedBeneficiariesAssisted(Integer verifiedBeneficiariesAssisted) { this.verifiedBeneficiariesAssisted = verifiedBeneficiariesAssisted; }
    public boolean isPrivateAddress() { return isPrivateAddress; }
    public void setPrivateAddress(boolean privateAddress) { isPrivateAddress = privateAddress; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

