package com.blanketrun.controller;

import com.blanketrun.model.*;
import com.blanketrun.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final UserRepository userRepo;
    private final OrganisationRepository orgRepo;
    private final VolunteerAvailabilityRepository volunteerRepo;
    private final NotificationRepository notificationRepo;

    public AuthController(
            UserRepository userRepo,
            OrganisationRepository orgRepo,
            VolunteerAvailabilityRepository volunteerRepo,
            NotificationRepository notificationRepo
    ) {
        this.userRepo = userRepo;
        this.orgRepo = orgRepo;
        this.volunteerRepo = volunteerRepo;
        this.notificationRepo = notificationRepo;
    }

    @PostMapping("/register")
    public Map<String, Object> register(@RequestBody Map<String, Object> body) {
        String name = String.valueOf(body.getOrDefault("name", "")).trim();
        String email = String.valueOf(body.getOrDefault("email", "")).trim().toLowerCase();
        UserRole role = UserRole.valueOf(String.valueOf(body.getOrDefault("role", "VOLUNTEER")));

        if (name.isBlank() || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name and email are required.");
        }
        if (userRepo.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        Organisation savedOrg = null;
        if ((role == UserRole.CENTRE_STAFF || role == UserRole.SHELTER_COORDINATOR)
                && body.get("organisationName") != null) {
            Organisation org = new Organisation();
            String prefix = role == UserRole.SHELTER_COORDINATOR ? "SH-" : "CC-";
            org.setId(prefix + UUID.randomUUID().toString().substring(0, 6));
            org.setName(String.valueOf(body.get("organisationName")).trim());
            org.setType(role == UserRole.SHELTER_COORDINATOR ? "SHELTER" : "COLLECTION_CENTRE");
            org.setAddress(String.valueOf(body.getOrDefault("address", "")));
            org.setCity(String.valueOf(body.getOrDefault("city", "")));
            org.setPublicAreaLabel(org.getCity());
            org.setLatitude(Double.parseDouble(String.valueOf(body.getOrDefault("latitude", 40.745))));
            org.setLongitude(Double.parseDouble(String.valueOf(body.getOrDefault("longitude", -73.98))));
            org.setCapacityOrStockTarget(Integer.parseInt(String.valueOf(body.getOrDefault("capacityOrStockTarget", 100))));
            org.setPrivateAddress(Boolean.parseBoolean(String.valueOf(body.getOrDefault("isPrivateAddress", false))));
            org.setContactName(name);
            org.setContactEmail(email);
            org.setApprovalStatus("PENDING");
            savedOrg = orgRepo.save(org);

            AppNotification n = new AppNotification();
            n.setId("NTF-" + UUID.randomUUID().toString().substring(0, 8));
            n.setRecipientRole("ADMIN");
            n.setType("SHELTER_REQUEST");
            n.setTitle("New Organisation Pending Approval: " + org.getName());
            n.setMessage(org.getName() + " registered by " + name);
            n.setReferenceId(org.getId());
            notificationRepo.save(n);
        }

        UserAccount user = new UserAccount();
        user.setId("USR-" + UUID.randomUUID().toString().substring(0, 8));
        user.setName(name);
        user.setEmail(email);
        user.setRole(role);
        user.setStatus("ACTIVE");
        if (savedOrg != null) user.setOrganisationId(savedOrg.getId());
        UserAccount savedUser = userRepo.save(user);

        if (role == UserRole.VOLUNTEER) {
            VolunteerAvailability vol = new VolunteerAvailability();
            vol.setUserId(savedUser.getId());
            vol.setAvailable(true);
            vol.setVehicleType(String.valueOf(body.getOrDefault("vehicleType", "CAR")));
            Object areasObj = body.get("serviceAreas");
            if (areasObj instanceof List<?> list) {
                vol.setPreferredAreas(String.join(",", list.stream().map(String::valueOf).toList()));
            }
            volunteerRepo.save(vol);
        }

        return savedOrg != null
                ? Map.of("user", savedUser, "organisation", savedOrg)
                : Map.of("user", savedUser);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        UserAccount user = userRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials."));
        if ("SUSPENDED".equals(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account suspended.");
        }
        return Map.of("user", user);
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        userRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Email not found."));
        return Map.of("message", "Password reset instructions initiated for " + email);
    }

    @PatchMapping("/profile")
    public UserAccount updateProfile(
            @RequestHeader("X-Actor-Id") String actorId,
            @RequestBody Map<String, Object> body
    ) {
        UserAccount user = userRepo.findById(actorId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (body.get("name") != null) {
            user.setName(String.valueOf(body.get("name")).trim());
        }
        return userRepo.save(user);
    }
}

