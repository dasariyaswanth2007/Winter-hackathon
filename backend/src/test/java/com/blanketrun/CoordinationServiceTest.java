package com.blanketrun;

import com.blanketrun.model.DeliveryTask;
import com.blanketrun.model.Donation;
import com.blanketrun.model.ShelterRequest;
import com.blanketrun.repository.DeliveryTaskRepository;
import com.blanketrun.repository.DonationRepository;
import com.blanketrun.repository.ShelterRequestRepository;
import com.blanketrun.service.CoordinationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class CoordinationServiceTest {

    @Autowired
    private CoordinationService service;

    @Autowired
    private DonationRepository donationRepo;

    @Autowired
    private ShelterRequestRepository requestRepo;

    @Autowired
    private DeliveryTaskRepository taskRepo;

    @Test
    void preventsOverAllocationAndDoubleTaskClaim() {
        Donation d = new Donation();
        d.setBatchCode("TEST-BATCH-01");
        d.setItemType("BLANKET");
        d.setCondition("GOOD");
        d.setQuantityReceived(100);
        d.setCentreId("CC-01");
        d.setReceivedDate(LocalDate.now());
        Donation savedDon = service.registerDonation(d, "USR-STAFF-01", "CENTRE_STAFF");

        ShelterRequest r = new ShelterRequest();
        r.setId("REQ-TEST-01");
        r.setShelterId("SH-01");
        r.setItemType("BLANKET");
        r.setQuantityRequested(60);
        r.setPriority("CRITICAL");
        r.setRequiredByDate(LocalDate.now().plusDays(1));
        r.setStatus("OPEN");
        requestRepo.save(r);

        DeliveryTask task = service.allocateAndCreateTask(
                r.getId(), savedDon.getId(), 60, "North Hub", "Harbor Shelter", "Urgent", "USR-ADMIN-01", "ADMIN"
        );

        Donation reloaded = donationRepo.findById(savedDon.getId()).orElseThrow();
        assertEquals(40, reloaded.getQuantityAvailable());
        assertEquals(60, reloaded.getQuantityAllocated());

        // First volunteer claim succeeds
        DeliveryTask claimed = service.claimTaskAtomically(task.getId(), "USR-VOL-01", "VOLUNTEER");
        assertEquals("USR-VOL-01", claimed.getVolunteerId());

        // Second volunteer concurrent claim fails with 409 Conflict
        assertThrows(ResponseStatusException.class, () ->
                service.claimTaskAtomically(task.getId(), "USR-VOL-02", "VOLUNTEER")
        );
    }
}

