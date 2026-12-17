package com.blanketrun.service;

import com.blanketrun.model.*;
import com.blanketrun.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class CoordinationService {
    private final DonationRepository donationRepo;
    private final ShelterRequestRepository requestRepo;
    private final AllocationRepository allocationRepo;
    private final DeliveryTaskRepository taskRepo;
    private final StockMovementRepository movementRepo;
    private final AuditLogRepository auditRepo;
    private final AwsIntegrationService awsService;

    public CoordinationService(
            DonationRepository donationRepo,
            ShelterRequestRepository requestRepo,
            AllocationRepository allocationRepo,
            DeliveryTaskRepository taskRepo,
            StockMovementRepository movementRepo,
            AuditLogRepository auditRepo,
            AwsIntegrationService awsService
    ) {
        this.donationRepo = donationRepo;
        this.requestRepo = requestRepo;
        this.allocationRepo = allocationRepo;
        this.taskRepo = taskRepo;
        this.movementRepo = movementRepo;
        this.auditRepo = auditRepo;
        this.awsService = awsService;
    }

    @Transactional
    public Donation registerDonation(Donation donation, String actorId, String actorRole) {
        if (donation.getQuantityReceived() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be positive.");
        }
        donation.setId("DON-" + UUID.randomUUID().toString().substring(0, 8));
        donation.setQuantityAvailable(donation.getQuantityReceived());
        donation.setQuantityAllocated(0);
        donation.setQuantityDispatched(0);
        donation.setQuantityDelivered(0);
        donation.setCreatedBy(actorId);
        donation.setQrCodeValue("BLANKETRUN:BATCH:" + donation.getId() + ":" + donation.getBatchCode());
        Donation saved = donationRepo.save(donation);

        recordMovement(saved.getId(), "RECEIVED", saved.getQuantityReceived(), saved.getQuantityAvailable(), saved.getId(), actorId, "Batch registered");
        recordAudit(actorId, actorRole, "DONATION_REGISTERED", "Donation", saved.getId(), "Registered " + saved.getQuantityReceived() + " " + saved.getItemType());
        return saved;
    }

    @Transactional
    public DeliveryTask allocateAndCreateTask(
            String requestId,
            String donationId,
            int quantity,
            String pickupLocation,
            String destination,
            String reason,
            String actorId,
            String actorRole
    ) {
        if (quantity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Allocation quantity must be positive.");
        }
        ShelterRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shelter request not found."));
        Donation don = donationRepo.findById(donationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Donation batch not found."));

        if (!don.getItemType().equals(req.getItemType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Item type mismatch.");
        }
        int remainingNeed = req.getQuantityRequested() - req.getQuantityAllocated();
        if (quantity > remainingNeed) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Exceeds remaining shelter need.");
        }

        // Atomic conditional DB update ensures available stock never becomes negative
        int updated = donationRepo.allocateStockAtomically(donationId, quantity);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Insufficient available stock or batch is damaged.");
        }

        req.setQuantityAllocated(req.getQuantityAllocated() + quantity);
        req.setStatus(req.getQuantityAllocated() >= req.getQuantityRequested() ? "ALLOCATED" : "PARTIALLY_ALLOCATED");
        req.setUpdatedAt(Instant.now());
        requestRepo.save(req);

        Allocation alloc = new Allocation();
        alloc.setId("ALC-" + UUID.randomUUID().toString().substring(0, 8));
        alloc.setRequestId(req.getId());
        alloc.setDonationId(don.getId());
        alloc.setQuantityAllocated(quantity);
        alloc.setStatus("ACTIVE");
        alloc.setReason(reason);
        alloc.setAllocatedBy(actorId);
        allocationRepo.save(alloc);

        DeliveryTask task = new DeliveryTask();
        task.setId("TSK-" + UUID.randomUUID().toString().substring(0, 8));
        task.setTaskCode("DLV-" + System.currentTimeMillis() % 100000);
        task.setAllocationId(alloc.getId());
        task.setPickupLocation(pickupLocation);
        task.setDestination(destination);
        task.setStatus(TaskStatus.AVAILABLE);
        task.setQrCodeValue("BLANKETRUN:TASK:" + task.getId() + ":" + don.getId());
        DeliveryTask savedTask = taskRepo.save(task);

        int newAvail = don.getQuantityAvailable() - quantity;
        recordMovement(don.getId(), "ALLOCATED", -quantity, newAvail, alloc.getId(), actorId, "Allocated to " + req.getId());
        recordAudit(actorId, actorRole, "ALLOCATION_APPROVED", "Allocation", alloc.getId(), "Allocated " + quantity + " units");
        awsService.publishNotificationEvent("ALLOCATION_APPROVED", "{\"taskId\":\"" + savedTask.getId() + "\"}");
        return savedTask;
    }

    /**
     * Concurrency-safe atomic task claiming.
     * Two concurrent volunteer claims hit the conditional UPDATE; exactly ONE gets updatedRows == 1.
     */
    @Transactional
    public DeliveryTask claimTaskAtomically(String taskId, String volunteerId, String actorRole) {
        int updated = taskRepo.claimTaskAtomically(taskId, volunteerId, Instant.now());
        if (updated == 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Task is no longer available (already claimed by another volunteer)."
            );
        }
        DeliveryTask claimed = taskRepo.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found."));
        recordAudit(volunteerId, actorRole, "TASK_CLAIMED", "DeliveryTask", taskId, "Volunteer claimed task atomically");
        awsService.publishNotificationEvent("TASK_CLAIMED", "{\"taskId\":\"" + taskId + "\",\"volunteerId\":\"" + volunteerId + "\"}");
        return claimed;
    }

    @Transactional
    public DeliveryTask updateTaskStatus(String taskId, TaskStatus nextStatus, String actorId, String actorRole) {
        DeliveryTask task = taskRepo.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found."));
        if ("VOLUNTEER".equals(actorRole) && !actorId.equals(task.getVolunteerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only update your own claimed task.");
        }
        task.setStatus(nextStatus);
        if (nextStatus == TaskStatus.PICKED_UP) task.setPickedUpAt(Instant.now());
        if (nextStatus == TaskStatus.DELIVERED) task.setDeliveredAt(Instant.now());
        if (nextStatus == TaskStatus.RECEIPT_CONFIRMED) task.setConfirmedAt(Instant.now());
        DeliveryTask saved = taskRepo.save(task);
        recordAudit(actorId, actorRole, "TASK_STATUS_UPDATED", "DeliveryTask", taskId, "Updated status to " + nextStatus);
        return saved;
    }

    public List<Donation> listDonations(String itemType) {
        if (itemType != null && !itemType.isBlank()) {
            return donationRepo.findByItemTypeAndQuantityAvailableGreaterThan(itemType, 0);
        }
        return donationRepo.findAll();
    }

    private void recordMovement(String donationId, String type, int delta, int balanceAfter, String refId, String actorId, String note) {
        StockMovement m = new StockMovement();
        m.setId("MOV-" + UUID.randomUUID().toString().substring(0, 8));
        m.setDonationId(donationId);
        m.setMovementType(type);
        m.setQuantityDelta(delta);
        m.setBalanceAfter(balanceAfter);
        m.setReferenceId(refId);
        m.setActorId(actorId);
        m.setNote(note);
        movementRepo.save(m);
    }

    private void recordAudit(String actorId, String actorRole, String action, String entityType, String entityId, String details) {
        AuditLog log = new AuditLog();
        log.setId("AUD-" + UUID.randomUUID().toString().substring(0, 8));
        log.setActorId(actorId);
        log.setActorRole(actorRole);
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDetails(details);
        auditRepo.save(log);
    }
}

