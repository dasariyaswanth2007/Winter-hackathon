package com.blanketrun.controller;

import com.blanketrun.model.*;
import com.blanketrun.repository.*;
import com.blanketrun.service.AwsIntegrationService;
import com.blanketrun.service.CoordinationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class BlanketRunController {
    private final CoordinationService service;
    private final UserRepository userRepo;
    private final OrganisationRepository orgRepo;
    private final DonationRepository donationRepo;
    private final ShelterRequestRepository requestRepo;
    private final AllocationRepository allocationRepo;
    private final DeliveryTaskRepository taskRepo;
    private final StockMovementRepository movementRepo;
    private final AuditLogRepository auditRepo;
    private final NotificationRepository notificationRepo;
    private final QrHandoverRepository qrRepo;
    private final VolunteerAvailabilityRepository volunteerRepo;
    private final AwsIntegrationService awsService;

    public BlanketRunController(
            CoordinationService service,
            UserRepository userRepo,
            OrganisationRepository orgRepo,
            DonationRepository donationRepo,
            ShelterRequestRepository requestRepo,
            AllocationRepository allocationRepo,
            DeliveryTaskRepository taskRepo,
            StockMovementRepository movementRepo,
            AuditLogRepository auditRepo,
            NotificationRepository notificationRepo,
            QrHandoverRepository qrRepo,
            VolunteerAvailabilityRepository volunteerRepo,
            AwsIntegrationService awsService
    ) {
        this.service = service;
        this.userRepo = userRepo;
        this.orgRepo = orgRepo;
        this.donationRepo = donationRepo;
        this.requestRepo = requestRepo;
        this.allocationRepo = allocationRepo;
        this.taskRepo = taskRepo;
        this.movementRepo = movementRepo;
        this.auditRepo = auditRepo;
        this.notificationRepo = notificationRepo;
        this.qrRepo = qrRepo;
        this.volunteerRepo = volunteerRepo;
        this.awsService = awsService;
    }

    @GetMapping("/bootstrap")
    public Map<String, Object> bootstrap() {
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("users", userRepo.findAll());
        state.put("organisations", orgRepo.findAll());
        state.put("donations", donationRepo.findAll());
        state.put("requests", requestRepo.findAll());
        state.put("allocations", allocationRepo.findAll());
        state.put("tasks", taskRepo.findAll());
        state.put("stockMovements", movementRepo.findAll());
        state.put("auditLogs", auditRepo.findAll());
        state.put("notifications", notificationRepo.findAll());
        state.put("qrRecords", qrRepo.findAll());
        state.put("volunteers", volunteerRepo.findAll());
        return state;
    }

    @GetMapping("/donations")
    public List<Donation> getDonations(@RequestParam(required = false) String itemType) {
        return service.listDonations(itemType);
    }

    @PostMapping("/donations")
    @PreAuthorize("hasAnyRole('ADMIN','CENTRE_STAFF') or @devModeGuard.isEnabled()")
    public Donation createDonation(
            @RequestBody Donation donation,
            @RequestHeader(value = "X-Actor-Id", defaultValue = "SYSTEM") String actorId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "CENTRE_STAFF") String actorRole
    ) {
        return service.registerDonation(donation, actorId, actorRole);
    }

    @PatchMapping("/donations/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','CENTRE_STAFF') or @devModeGuard.isEnabled()")
    public Donation updateDonation(@PathVariable String id, @RequestBody Map<String, Object> patch) {
        Donation d = donationRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Donation not found."));
        if (patch.get("condition") != null) d.setCondition(String.valueOf(patch.get("condition")));
        if (patch.get("notes") != null) d.setNotes(String.valueOf(patch.get("notes")));
        if (patch.get("quantityAdjustmentDelta") != null) {
            int delta = Integer.parseInt(String.valueOf(patch.get("quantityAdjustmentDelta")));
            int nextAvail = d.getQuantityAvailable() + delta;
            if (nextAvail < 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Available stock cannot become negative.");
            }
            d.setQuantityAvailable(nextAvail);
            d.setQuantityReceived(d.getQuantityReceived() + delta);
        }
        return donationRepo.save(d);
    }

    @GetMapping("/shelter-requests")
    public List<ShelterRequest> getRequests() {
        return requestRepo.findAll();
    }

    @PostMapping("/shelter-requests")
    @PreAuthorize("hasAnyRole('ADMIN','SHELTER_COORDINATOR') or @devModeGuard.isEnabled()")
    public ShelterRequest createRequest(@RequestBody ShelterRequest request) {
        if (request.getQuantityRequested() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be positive.");
        }
        request.setId("REQ-" + UUID.randomUUID().toString().substring(0, 8));
        request.setStatus("OPEN");
        return requestRepo.save(request);
    }

    @PatchMapping("/shelter-requests/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SHELTER_COORDINATOR') or @devModeGuard.isEnabled()")
    public ShelterRequest updateRequest(@PathVariable String id, @RequestBody Map<String, Object> patch) {
        ShelterRequest req = requestRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        if (Boolean.TRUE.equals(patch.get("cancel"))) {
            req.setStatus("CANCELLED");
            return requestRepo.save(req);
        }
        if (patch.get("quantityRequested") != null) {
            int qty = Integer.parseInt(String.valueOf(patch.get("quantityRequested")));
            if (qty < req.getQuantityDispatched()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot reduce below dispatched units.");
            }
            req.setQuantityRequested(qty);
        }
        if (patch.get("priority") != null) req.setPriority(String.valueOf(patch.get("priority")));
        return requestRepo.save(req);
    }

    @PostMapping("/allocations")
    @PreAuthorize("hasRole('ADMIN') or @devModeGuard.isEnabled()")
    public Map<String, Object> allocateStock(
            @RequestBody Map<String, Object> body,
            @RequestHeader(value = "X-Actor-Id", defaultValue = "SYSTEM") String actorId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "ADMIN") String actorRole
    ) {
        DeliveryTask task = service.allocateAndCreateTask(
                String.valueOf(body.get("requestId")),
                String.valueOf(body.get("donationId")),
                Integer.parseInt(String.valueOf(body.get("quantity"))),
                String.valueOf(body.getOrDefault("pickupLocation", "Collection Centre")),
                String.valueOf(body.getOrDefault("destination", "Shelter")),
                String.valueOf(body.getOrDefault("reason", "Admin allocation")),
                actorId,
                actorRole
        );
        return Map.of("task", task);
    }

    @GetMapping("/tasks/available")
    public List<DeliveryTask> listAvailableTasks() {
        return taskRepo.findByStatus(TaskStatus.AVAILABLE);
    }

    @PostMapping("/tasks/{taskId}/claim")
    public DeliveryTask claimTask(
            @PathVariable String taskId,
            @RequestHeader(value = "X-Actor-Id") String volunteerId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "VOLUNTEER") String actorRole
    ) {
        return service.claimTaskAtomically(taskId, volunteerId, actorRole);
    }

    @PostMapping("/tasks/{taskId}/assign")
    @PreAuthorize("hasRole('ADMIN') or @devModeGuard.isEnabled()")
    public DeliveryTask assignTask(
            @PathVariable String taskId,
            @RequestBody Map<String, String> body
    ) {
        DeliveryTask task = taskRepo.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found."));
        task.setVolunteerId(body.get("volunteerId"));
        if (task.getStatus() == TaskStatus.AVAILABLE) task.setStatus(TaskStatus.CLAIMED);
        return taskRepo.save(task);
    }

    @PostMapping("/tasks/{taskId}/release")
    public DeliveryTask releaseTask(@PathVariable String taskId) {
        DeliveryTask task = taskRepo.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found."));
        if (task.getStatus() != TaskStatus.CLAIMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only CLAIMED tasks can be released.");
        }
        task.setVolunteerId(null);
        task.setClaimedAt(null);
        task.setStatus(TaskStatus.AVAILABLE);
        return taskRepo.save(task);
    }

    @PatchMapping("/tasks/{taskId}/status")
    public DeliveryTask updateTaskStatus(
            @PathVariable String taskId,
            @RequestBody Map<String, String> body,
            @RequestHeader(value = "X-Actor-Id") String actorId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "VOLUNTEER") String actorRole
    ) {
        TaskStatus next = TaskStatus.valueOf(body.get("status"));
        return service.updateTaskStatus(taskId, next, actorId, actorRole);
    }

    @PostMapping("/deliveries/{id}/confirm")
    public DeliveryTask confirmDelivery(
            @PathVariable String id,
            @RequestHeader(value = "X-Actor-Id") String actorId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "SHELTER_COORDINATOR") String actorRole
    ) {
        return service.updateTaskStatus(id, TaskStatus.RECEIPT_CONFIRMED, actorId, actorRole);
    }

    @PatchMapping("/organisations/{id}/approval")
    @PreAuthorize("hasRole('ADMIN') or @devModeGuard.isEnabled()")
    public Organisation updateOrgApproval(
            @PathVariable String id,
            @RequestBody Map<String, String> body
    ) {
        Organisation org = orgRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Organisation not found."));
        org.setApprovalStatus(body.get("status"));
        return orgRepo.save(org);
    }

    @PatchMapping("/users/{id}/status")
    @PreAuthorize("hasRole('ADMIN') or @devModeGuard.isEnabled()")
    public UserAccount updateUserStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body
    ) {
        UserAccount u = userRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        u.setStatus(body.get("status"));
        return userRepo.save(u);
    }

    @PatchMapping("/volunteers/availability")
    public VolunteerAvailability updateVolunteerAvailability(
            @RequestHeader("X-Actor-Id") String actorId,
            @RequestBody Map<String, Object> body
    ) {
        VolunteerAvailability vol = volunteerRepo.findById(actorId).orElseGet(() -> {
            VolunteerAvailability v = new VolunteerAvailability();
            v.setUserId(actorId);
            return v;
        });
        vol.setAvailable(Boolean.parseBoolean(String.valueOf(body.getOrDefault("isAvailable", true))));
        if (body.get("vehicleType") != null) vol.setVehicleType(String.valueOf(body.get("vehicleType")));
        if (body.get("preferredAreas") instanceof List<?> list) {
            vol.setPreferredAreas(String.join(",", list.stream().map(String::valueOf).toList()));
        }
        return volunteerRepo.save(vol);
    }

    @GetMapping("/notifications")
    public List<AppNotification> listNotifications() {
        return notificationRepo.findAll();
    }

    @PatchMapping("/notifications/{id}/read")
    public AppNotification markNotificationRead(@PathVariable String id) {
        AppNotification n = notificationRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found."));
        n.setRead(true);
        return notificationRepo.save(n);
    }

    @PostMapping("/notifications/read-all")
    public void markAllRead() {
        List<AppNotification> all = notificationRepo.findAll();
        all.forEach(n -> n.setRead(true));
        notificationRepo.saveAll(all);
    }

    @GetMapping("/admin/summary")
    public Map<String, Object> adminSummary() {
        return Map.of(
                "totalBatches", service.listDonations(null).size(),
                "totalRequests", requestRepo.count(),
                "availableTasks", taskRepo.findByStatus(TaskStatus.AVAILABLE).size(),
                "auditEntries", auditRepo.count()
        );
    }

    @PostMapping("/storage/presigned-upload")
    public Map<String, Object> presignedUpload(@RequestBody Map<String, String> body) {
        return awsService.createPresignedUploadUrl(
                body.getOrDefault("fileName", "photo.jpg"),
                body.getOrDefault("contentType", "image/jpeg")
        );
    }
}
