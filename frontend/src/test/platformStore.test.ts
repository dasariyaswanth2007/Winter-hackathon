import { describe, expect, it } from 'vitest';
import {
  computeWinterRiskAssessments,
  generateMatchingSuggestions,
} from '../services/algorithms';
import { LocalCoordinationEngine, PlatformError } from '../services/platformStore';

function setupWorkspace(engine: LocalCoordinationEngine) {
  const { user: admin } = engine.registerUser({
    name: 'Admin User',
    email: 'admin@org.test',
    password: 'password123',
    role: 'ADMIN',
  });
  const { user: staff, organisation: centre } = engine.registerUser({
    name: 'Centre Staff',
    email: 'staff@org.test',
    password: 'password123',
    role: 'CENTRE_STAFF',
    organisationName: 'North Hub',
    address: '100 Main St',
    city: 'North District',
    latitude: 40.7685,
    longitude: -73.9818,
  });
  const { user: shelterCoord, organisation: shelter } = engine.registerUser({
    name: 'Shelter Coord',
    email: 'shelter@org.test',
    password: 'password123',
    role: 'SHELTER_COORDINATOR',
    organisationName: 'Harbor Shelter',
    address: '200 Pier St',
    city: 'South Harbor',
    latitude: 40.7081,
    longitude: -74.006,
  });
  const { user: vol1 } = engine.registerUser({
    name: 'Volunteer One',
    email: 'vol1@org.test',
    password: 'password123',
    role: 'VOLUNTEER',
    serviceAreas: ['North District', 'South Harbor'],
  });
  const { user: vol2 } = engine.registerUser({
    name: 'Volunteer Two',
    email: 'vol2@org.test',
    password: 'password123',
    role: 'VOLUNTEER',
    serviceAreas: ['South Harbor'],
  });

  engine.updateOrganisationApproval(admin, centre!.id, 'APPROVED');
  engine.updateOrganisationApproval(admin, shelter!.id, 'APPROVED');

  return { admin, staff, shelterCoord, vol1, vol2, centre: centre!, shelter: shelter! };
}

describe('Blanket Run Engine — Zero-Dummy-Data End-to-End Workflows', () => {
  it('starts completely empty with zero dummy records', () => {
    const engine = new LocalCoordinationEngine(false);
    const state = engine.getState();
    expect(state.users).toHaveLength(0);
    expect(state.organisations).toHaveLength(0);
    expect(state.donations).toHaveLength(0);
    expect(state.requests).toHaveLength(0);
    expect(state.tasks).toHaveLength(0);
  });

  it('registers valid donations, records stock movement, and rejects negative quantities', () => {
    const engine = new LocalCoordinationEngine(false);
    const { staff, centre } = setupWorkspace(engine);

    expect(() =>
      engine.registerDonation(staff, {
        itemType: 'BLANKET',
        quantity: -5,
        condition: 'GOOD',
        centreId: centre.id,
        receivedDate: '2026-12-17',
      })
    ).toThrow(PlatformError);

    const created = engine.registerDonation(staff, {
      itemType: 'BLANKET',
      quantity: 100,
      condition: 'NEW',
      centreId: centre.id,
      receivedDate: '2026-12-17',
    });

    expect(created.quantityReceived).toBe(100);
    expect(created.quantityAvailable).toBe(100);
    expect(engine.getState().stockMovements[0].movementType).toBe('RECEIVED');
    expect(engine.getState().stockMovements[0].quantityDelta).toBe(100);
  });

  it('prevents over-allocation and negative available inventory', () => {
    const engine = new LocalCoordinationEngine(false);
    const { admin, staff, shelterCoord, centre, shelter } = setupWorkspace(engine);

    const don = engine.registerDonation(staff, {
      itemType: 'BLANKET',
      quantity: 18,
      condition: 'GOOD',
      centreId: centre.id,
      receivedDate: '2026-12-17',
    });

    const req = engine.createShelterRequest(shelterCoord, {
      shelterId: shelter.id,
      itemType: 'BLANKET',
      quantityRequested: 40,
      priority: 'CRITICAL',
      requiredByDate: '2026-12-19',
    });

    expect(() =>
      engine.allocateStock(admin, {
        requestId: req.id,
        donationId: don.id,
        quantity: 25,
      })
    ).toThrow(/exceeds available batch stock/);

    const { task } = engine.allocateStock(admin, {
      requestId: req.id,
      donationId: don.id,
      quantity: 18,
    });
    expect(don.quantityAvailable).toBe(0);
    expect(don.quantityAllocated).toBe(18);
    expect(task.status).toBe('AVAILABLE');
  });

  it('prevents concurrent double-claim by two volunteers on the same task', () => {
    const engine = new LocalCoordinationEngine(false);
    const { admin, staff, shelterCoord, vol1, vol2, centre, shelter } = setupWorkspace(engine);

    const don = engine.registerDonation(staff, {
      itemType: 'JACKET',
      quantity: 30,
      condition: 'NEW',
      centreId: centre.id,
      receivedDate: '2026-12-17',
    });
    const req = engine.createShelterRequest(shelterCoord, {
      shelterId: shelter.id,
      itemType: 'JACKET',
      quantityRequested: 30,
      priority: 'HIGH',
      requiredByDate: '2026-12-19',
    });
    const { task } = engine.allocateStock(admin, {
      requestId: req.id,
      donationId: don.id,
      quantity: 30,
    });

    const snapshotVersion = task.version;
    const claimed = engine.claimTask(vol1, task.id, snapshotVersion);
    expect(claimed.status).toBe('CLAIMED');
    expect(claimed.volunteerId).toBe(vol1.id);

    expect(() => engine.claimTask(vol2, task.id, snapshotVersion)).toThrow(
      /no longer available/
    );
  });

  it('executes complete donation-to-delivery lifecycle and safe request cancellation', () => {
    const engine = new LocalCoordinationEngine(false);
    const { admin, staff, shelterCoord, vol1, centre, shelter } = setupWorkspace(engine);

    const donation = engine.registerDonation(staff, {
      itemType: 'BLANKET',
      quantity: 100,
      condition: 'GOOD',
      centreId: centre.id,
      receivedDate: '2026-12-17',
    });

    const req = engine.createShelterRequest(shelterCoord, {
      shelterId: shelter.id,
      itemType: 'BLANKET',
      quantityRequested: 60,
      priority: 'CRITICAL',
      requiredByDate: '2026-12-19',
    });

    const { task } = engine.allocateStock(admin, {
      requestId: req.id,
      donationId: donation.id,
      quantity: 60,
    });

    engine.claimTask(vol1, task.id, task.version);
    engine.updateTaskStatus(vol1, task.id, 'PICKED_UP');
    engine.updateTaskStatus(vol1, task.id, 'IN_TRANSIT');
    engine.updateTaskStatus(vol1, task.id, 'DELIVERED');
    engine.confirmDeliveryReceipt(shelterCoord, task.id, { receivedQuantity: 60 });

    expect(donation.quantityAvailable).toBe(40);
    expect(donation.quantityDelivered).toBe(60);
    expect(req.status).toBe('FULFILLED');
    expect(task.status).toBe('RECEIPT_CONFIRMED');

    // Also verify role enforcement & safe cancellation on remaining 40 blankets
    expect(() =>
      engine.updateOrganisationApproval(vol1, shelter.id, 'REJECTED')
    ).toThrow(/Permission denied/);

    const req2 = engine.createShelterRequest(shelterCoord, {
      shelterId: shelter.id,
      itemType: 'BLANKET',
      quantityRequested: 40,
      priority: 'MEDIUM',
      requiredByDate: '2026-12-20',
    });
    engine.allocateStock(admin, {
      requestId: req2.id,
      donationId: donation.id,
      quantity: 40,
    });
    expect(donation.quantityAvailable).toBe(0);

    engine.updateOrCancelShelterRequest(shelterCoord, req2.id, { cancel: true });
    expect(donation.quantityAvailable).toBe(40);
    expect(donation.quantityAllocated).toBe(0);
  });

  it('produces explainable matching suggestions and honest Winter Risk Scores', () => {
    const engine = new LocalCoordinationEngine(false);
    const { staff, shelterCoord, centre, shelter } = setupWorkspace(engine);

    engine.registerDonation(staff, {
      itemType: 'BLANKET',
      quantity: 50,
      condition: 'NEW',
      centreId: centre.id,
      receivedDate: '2026-12-17',
    });
    engine.createShelterRequest(shelterCoord, {
      shelterId: shelter.id,
      itemType: 'BLANKET',
      quantityRequested: 50,
      priority: 'CRITICAL',
      requiredByDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    });

    const state = engine.getState();
    const suggestions = generateMatchingSuggestions(
      state.donations,
      state.requests,
      state.organisations
    );
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].suggestedQuantity).toBe(50);

    const risks = computeWinterRiskAssessments(state.organisations, state.requests, false);
    expect(risks).toHaveLength(1);
    expect(risks[0].weatherStatus).toBe('UNAVAILABLE');
    expect(risks[0].category).toBe('CRITICAL');
  });
});
