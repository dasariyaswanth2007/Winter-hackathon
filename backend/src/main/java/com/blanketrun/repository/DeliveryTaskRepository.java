package com.blanketrun.repository;

import com.blanketrun.model.DeliveryTask;
import com.blanketrun.model.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;

public interface DeliveryTaskRepository extends JpaRepository<DeliveryTask, String> {
    List<DeliveryTask> findByStatus(TaskStatus status);

    /**
     * Atomic conditional update guaranteeing only ONE volunteer can claim a task.
     */
    @Modifying
    @Query("UPDATE DeliveryTask t SET t.volunteerId = :volunteerId, t.status = 'CLAIMED', " +
           "t.claimedAt = :now, t.version = t.version + 1 " +
           "WHERE t.id = :taskId AND t.status = 'AVAILABLE' AND t.volunteerId IS NULL")
    int claimTaskAtomically(
            @Param("taskId") String taskId,
            @Param("volunteerId") String volunteerId,
            @Param("now") Instant now
    );
}

