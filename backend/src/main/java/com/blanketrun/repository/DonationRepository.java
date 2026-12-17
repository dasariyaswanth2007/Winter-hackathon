package com.blanketrun.repository;

import com.blanketrun.model.Donation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface DonationRepository extends JpaRepository<Donation, String> {
    List<Donation> findByItemTypeAndQuantityAvailableGreaterThan(String itemType, int minQty);

    @Modifying
    @Query("UPDATE Donation d SET d.quantityAvailable = d.quantityAvailable - :qty, " +
           "d.quantityAllocated = d.quantityAllocated + :qty " +
           "WHERE d.id = :id AND d.quantityAvailable >= :qty AND d.condition <> 'DAMAGED'")
    int allocateStockAtomically(@Param("id") String donationId, @Param("qty") int quantity);
}

