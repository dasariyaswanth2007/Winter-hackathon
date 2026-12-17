package com.blanketrun.model;

import jakarta.persistence.*;

@Entity
@Table(name = "volunteer_availability")
public class VolunteerAvailability {
    @Id
    @Column(name = "user_id")
    private String userId;

    @Column(name = "is_available", nullable = false)
    private boolean isAvailable = true;

    @Column(name = "preferred_areas")
    private String preferredAreas;

    @Column(name = "active_task_count", nullable = false)
    private int activeTaskCount = 0;

    @Column(name = "completed_deliveries", nullable = false)
    private int completedDeliveries = 0;

    @Column(name = "vehicle_type", nullable = false)
    private String vehicleType = "CAR";

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public boolean isAvailable() { return isAvailable; }
    public void setAvailable(boolean available) { isAvailable = available; }
    public String getPreferredAreas() { return preferredAreas; }
    public void setPreferredAreas(String preferredAreas) { this.preferredAreas = preferredAreas; }
    public int getActiveTaskCount() { return activeTaskCount; }
    public void setActiveTaskCount(int activeTaskCount) { this.activeTaskCount = activeTaskCount; }
    public int getCompletedDeliveries() { return completedDeliveries; }
    public void setCompletedDeliveries(int completedDeliveries) { this.completedDeliveries = completedDeliveries; }
    public String getVehicleType() { return vehicleType; }
    public void setVehicleType(String vehicleType) { this.vehicleType = vehicleType; }
}

