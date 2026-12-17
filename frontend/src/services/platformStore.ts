import {
  Allocation,
  AppNotification,
  ApprovalStatus,
  AuditLog,
  DeliveryTask,
  Donation,
  ItemCategory,
  ItemCondition,
  JourneyStage,
  NotificationType,
  Organisation,
  OrganisationType,
  QrHandoverRecord,
  RequestPriority,
  ShelterRequest,
  StockMovement,
  TaskStatus,
  User,
  UserRole,
  VolunteerProfile,
} from '../types/domain';
import { haversineDistanceKm } from './algorithms';

const STORAGE_KEY = 'blanket_run_local_store_v1';
const CREDENTIALS_KEY = 'blanket_run_local_credentials_v1';

export interface PlatformState {
  users: User[];
  organisations: Organisation[];
  donations: Donation[];
  requests: ShelterRequest[];
  allocations: Allocation[];
  tasks: DeliveryTask[];
  stockMovements: StockMovement[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  qrRecords: QrHandoverRecord[];
  volunteers: VolunteerProfile[];
}

function createEmptyState(): PlatformState {
  return {
    users: [],
    organisations: [],
    donations: [],
    requests: [],
    allocations: [],
    tasks: [],
    stockMovements: [],
    auditLogs: [],
    notifications: [],
    qrRecords: [],
    volunteers: [],
  };
}

export class PlatformError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'PlatformError';
    this.statusCode = statusCode;
  }
}

export class LocalCoordinationEngine {
  private state: PlatformState;
  private credentials: Record<string, string> = {};
  private listeners: Set<() => void> = new Set();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    if (persist && typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const savedCreds = window.localStorage.getItem(CREDENTIALS_KEY);
      if (savedCreds) {
        try {
          this.credentials = JSON.parse(savedCreds);
        } catch {
          this.credentials = {};
        }
      }
      if (saved) {
        try {
          this.state = JSON.parse(saved);
          return;
        } catch {
          // Fall through to clean empty state
        }
      }
    }
    this.state = createEmptyState();
  }

  private persistState() {
    if (this.persist && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      window.localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(this.credentials));
    }
    this.listeners.forEach((fn) => fn());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  clearAllLocalData() {
    this.state = createEmptyState();
    this.credentials = {};
    this.persistState();
  }

  getState(): PlatformState {
    return this.state;
  }

  private requireRole(actor: User, allowedRoles: UserRole[], actionLabel: string) {
    if (!allowedRoles.includes(actor.role)) {
      throw new PlatformError(
        `Permission denied: role ${actor.role} cannot perform "${actionLabel}".`,
        403
      );
    }
  }

  private nextId(prefix: string, items: { id: string }[]): string {
    const num = items.length + 1;
    return `${prefix}-${String(num).padStart(3, '0')}-${Date.now().toString().slice(-4)}`;
  }

  private appendAudit(
    actor: User,
    action: string,
    entityType: string,
    entityId: string,
    details: string
  ) {
    this.state.auditLogs.unshift({
      id: this.nextId('AUD', this.state.auditLogs),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    });
  }

  private appendNotification(
    recipientRole: UserRole | 'ALL',
    type: NotificationType,
    title: string,
    message: string,
    referenceId?: string
  ) {
    this.state.notifications.unshift({
      id: this.nextId('NTF', this.state.notifications),
      recipientRole,
      type,
      title,
      message,
      channel: 'IN_APP',
      deliveryState: 'SENT_IN_APP',
      read: false,
      referenceId,
      createdAt: new Date().toISOString(),
    });
  }

  private appendQrRecord(
    qrCodeValue: string,
    donationId: string,
    stage: JourneyStage,
    actor: User,
    notes: string,
    taskId?: string
  ) {
    this.state.qrRecords.push({
      id: this.nextId('QR', this.state.qrRecords),
      qrCodeValue,
      donationId,
      taskId,
      stage,
      scannedById: actor.id,
      scannedByName: actor.name,
      scannedByRole: actor.role,
      notes,
      timestamp: new Date().toISOString(),
    });
  }

  // --- AUTH & USER REGISTRATION ---
  registerUser(input: {
    name: string;
    email: string;
    password?: string;
    role: UserRole;
    organisationName?: string;
    organisationType?: OrganisationType;
    address?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
    capacityOrStockTarget?: number;
    isPrivateAddress?: boolean;
    serviceAreas?: string[];
    vehicleType?: VolunteerProfile['vehicleType'];
  }): { user: User; organisation?: Organisation } {
    const emailNorm = input.email.trim().toLowerCase();
    if (!emailNorm) throw new PlatformError('Email is required.', 400);
    if (this.state.users.some((u) => u.email.toLowerCase() === emailNorm)) {
      throw new PlatformError('An account with this email already exists.', 409);
    }

    let org: Organisation | undefined;
    if (
      (input.role === 'SHELTER_COORDINATOR' || input.role === 'CENTRE_STAFF') &&
      input.organisationName?.trim()
    ) {
      const orgType: OrganisationType =
        input.role === 'SHELTER_COORDINATOR' ? 'SHELTER' : 'COLLECTION_CENTRE';
      const hasAdmin = this.state.users.some((u) => u.role === 'ADMIN');
      org = {
        id: `${orgType === 'SHELTER' ? 'SH' : 'CC'}-${String(this.state.organisations.length + 1).padStart(2, '0')}`,
        name: input.organisationName.trim(),
        type: orgType,
        address: input.address?.trim() || 'Address provided at onboarding',
        publicAreaLabel: input.city?.trim() || 'District',
        city: input.city?.trim() || 'City',
        latitude: input.latitude ?? 40.745,
        longitude: input.longitude ?? -73.98,
        contactName: input.name.trim(),
        contactEmail: emailNorm,
        contactPhone: '',
        capacityOrStockTarget: input.capacityOrStockTarget ?? 100,
        currentShelterStock: orgType === 'SHELTER' ? 0 : undefined,
        verifiedBeneficiariesAssisted: 0,
        isPrivateAddress: Boolean(input.isPrivateAddress),
        // Require admin approval once an admin exists; if first workspace setup before an admin, still stays PENDING until approved by an Admin
        approvalStatus: hasAdmin ? 'PENDING' : 'PENDING',
        createdAt: new Date().toISOString(),
      };
      this.state.organisations.push(org);
    }

    const user: User = {
      id: this.nextId('USR', this.state.users),
      name: input.name.trim(),
      email: emailNorm,
      role: input.role,
      status: 'ACTIVE',
      organisationId: org?.id,
      organisationName: org?.name,
      serviceAreas: input.serviceAreas || [],
      createdAt: new Date().toISOString(),
    };
    this.state.users.push(user);
    if (input.password) {
      this.credentials[emailNorm] = input.password;
    }

    if (input.role === 'VOLUNTEER') {
      this.state.volunteers.push({
        userId: user.id,
        name: user.name,
        isAvailable: true,
        preferredAreas: user.serviceAreas || [],
        activeTaskCount: 0,
        completedDeliveries: 0,
        baseLatitude: input.latitude ?? 40.742,
        baseLongitude: input.longitude ?? -73.982,
        vehicleType: input.vehicleType || 'CAR',
      });
    }

    if (org) {
      this.appendNotification(
        'ADMIN',
        'SHELTER_REQUEST',
        `New ${org.type === 'SHELTER' ? 'Shelter' : 'Collection Centre'} Pending Approval`,
        `${org.name} registered by ${user.name} and awaits administrator approval.`,
        org.id
      );
    }

    this.persistState();
    return { user, organisation: org };
  }

  loginUser(email: string, password: string): User {
    const emailNorm = email.trim().toLowerCase();
    const user = this.state.users.find((u) => u.email.toLowerCase() === emailNorm);
    if (!user) {
      throw new PlatformError('No account found for that email address.', 401);
    }
    const storedPassword = this.credentials[emailNorm];
    if (storedPassword && storedPassword !== password) {
      throw new PlatformError('Invalid password.', 401);
    }
    if (user.status === 'SUSPENDED') {
      throw new PlatformError('This account has been suspended by an administrator.', 403);
    }
    return user;
  }

  updateUserProfile(userId: string, patch: { name: string; serviceAreas?: string[] }): User {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) throw new PlatformError('User not found.', 404);
    if (patch.name.trim()) user.name = patch.name.trim();
    if (patch.serviceAreas) user.serviceAreas = patch.serviceAreas;
    const vol = this.state.volunteers.find((v) => v.userId === userId);
    if (vol) {
      vol.name = user.name;
      if (patch.serviceAreas) vol.preferredAreas = patch.serviceAreas;
    }
    this.persistState();
    return user;
  }

  // --- ADMIN: ORGANISATION APPROVAL & USER MANAGEMENT ---
  updateOrganisationApproval(
    actor: User,
    orgId: string,
    status: ApprovalStatus
  ): Organisation {
    this.requireRole(actor, ['ADMIN'], 'approve or reject organisations');
    const org = this.state.organisations.find((o) => o.id === orgId);
    if (!org) throw new PlatformError('Organisation not found.', 404);
    org.approvalStatus = status;
    this.appendAudit(
      actor,
      `ORGANISATION_${status}`,
      'Organisation',
      org.id,
      `${org.name} marked as ${status}`
    );
    this.appendNotification(
      org.type === 'SHELTER' ? 'SHELTER_COORDINATOR' : 'CENTRE_STAFF',
      'ALLOCATION_APPROVED',
      `Organisation ${status}: ${org.name}`,
      `Administrator ${actor.name} updated ${org.name} status to ${status}.`,
      org.id
    );
    this.persistState();
    return org;
  }

  updateUserStatus(actor: User, userId: string, status: User['status']): User {
    this.requireRole(actor, ['ADMIN'], 'manage user status');
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) throw new PlatformError('User not found.', 404);
    user.status = status;
    this.appendAudit(
      actor,
      'USER_STATUS_UPDATED',
      'User',
      user.id,
      `Changed ${user.email} status to ${status}`
    );
    this.persistState();
    return user;
  }

  // --- DONATIONS & INVENTORY ---
  registerDonation(
    actor: User,
    input: {
      itemType: ItemCategory;
      quantity: number;
      condition: ItemCondition;
      size?: string;
      centreId: string;
      receivedDate: string;
      photoUrl?: string;
      notes?: string;
      inspectionOutcome?: Donation['inspectionOutcome'];
    }
  ): Donation {
    this.requireRole(actor, ['ADMIN', 'CENTRE_STAFF'], 'register donation');

    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw new PlatformError('Donation quantity must be a positive integer.', 400);
    }

    const centre = this.state.organisations.find(
      (o) => o.id === input.centreId && o.type === 'COLLECTION_CENTRE'
    );
    if (!centre) {
      throw new PlatformError('Selected collection centre not found.', 404);
    }
    if (actor.role === 'CENTRE_STAFF' && actor.organisationId && actor.organisationId !== centre.id) {
      throw new PlatformError('Permission denied: you can only register batches for your own collection centre.', 403);
    }
    if (centre.approvalStatus !== 'APPROVED') {
      throw new PlatformError('Collection centre must be approved by an administrator first.', 403);
    }

    const seq = this.state.donations.length + 1;
    const id = `DON-${String(seq).padStart(3, '0')}`;
    const year = new Date().getFullYear();
    const batchCode = `BR-${year}-${String(seq).padStart(3, '0')}`;
    const qrCodeValue = `BLANKETRUN:BATCH:${id}:${batchCode}`;

    const donation: Donation = {
      id,
      batchCode,
      itemType: input.itemType,
      condition: input.condition,
      size: input.size?.trim() || 'Assorted',
      quantityReceived: input.quantity,
      quantityAvailable: input.quantity,
      quantityAllocated: 0,
      quantityDispatched: 0,
      quantityDelivered: 0,
      centreId: centre.id,
      centreName: centre.name,
      receivedDate: input.receivedDate,
      photoUrl: input.photoUrl,
      qrCodeValue,
      inspectionOutcome:
        input.inspectionOutcome ||
        (input.condition === 'DAMAGED' ? 'POSSIBLE_DAMAGE' : 'POTENTIALLY_USABLE'),
      inspectionVerifiedBy: actor.name,
      notes: input.notes?.trim(),
      createdBy: actor.id,
      createdAt: new Date().toISOString(),
    };

    this.state.donations.unshift(donation);
    this.state.stockMovements.unshift({
      id: this.nextId('MOV', this.state.stockMovements),
      donationId: donation.id,
      batchCode: donation.batchCode,
      itemType: donation.itemType,
      movementType: 'RECEIVED',
      quantityDelta: donation.quantityReceived,
      balanceAfter: donation.quantityAvailable,
      referenceId: donation.id,
      actorId: actor.id,
      actorName: actor.name,
      note: `Registered ${donation.quantityReceived} ${donation.itemType} (${donation.condition}) at ${centre.name}`,
      createdAt: new Date().toISOString(),
    });

    this.appendQrRecord(
      qrCodeValue,
      donation.id,
      'REGISTERED',
      actor,
      `Batch ${batchCode} registered (${donation.quantityReceived} units)`
    );

    this.appendAudit(
      actor,
      'DONATION_REGISTERED',
      'Donation',
      donation.id,
      `Registered ${donation.quantityReceived} ${donation.itemType} at ${centre.name}`
    );

    this.appendNotification(
      'ADMIN',
      'DONATION_REGISTERED',
      `New Batch Registered: ${batchCode}`,
      `${donation.quantityReceived} ${donation.itemType.toLowerCase()} units logged at ${centre.name}.`,
      donation.id
    );

    this.persistState();
    return donation;
  }

  updateDonation(
    actor: User,
    donationId: string,
    patch: {
      condition?: ItemCondition;
      size?: string;
      notes?: string;
      quantityAdjustmentDelta?: number;
      inspectionOutcome?: Donation['inspectionOutcome'];
    }
  ): Donation {
    this.requireRole(actor, ['ADMIN', 'CENTRE_STAFF'], 'edit donation');
    const don = this.state.donations.find((d) => d.id === donationId);
    if (!don) throw new PlatformError('Donation batch not found.', 404);
    if (actor.role === 'CENTRE_STAFF' && actor.organisationId && actor.organisationId !== don.centreId) {
      throw new PlatformError('Permission denied: batch belongs to another collection centre.', 403);
    }

    if (patch.quantityAdjustmentDelta !== undefined && patch.quantityAdjustmentDelta !== 0) {
      const nextAvail = don.quantityAvailable + patch.quantityAdjustmentDelta;
      if (nextAvail < 0) {
        throw new PlatformError(
          `Cannot adjust stock below zero (available: ${don.quantityAvailable}).`,
          409
        );
      }
      don.quantityAvailable = nextAvail;
      don.quantityReceived += patch.quantityAdjustmentDelta;
      this.state.stockMovements.unshift({
        id: this.nextId('MOV', this.state.stockMovements),
        donationId: don.id,
        batchCode: don.batchCode,
        itemType: don.itemType,
        movementType: 'ADJUSTMENT',
        quantityDelta: patch.quantityAdjustmentDelta,
        balanceAfter: don.quantityAvailable,
        referenceId: don.id,
        actorId: actor.id,
        actorName: actor.name,
        note: `Manual inventory adjustment (${patch.quantityAdjustmentDelta > 0 ? '+' : ''}${patch.quantityAdjustmentDelta})`,
        createdAt: new Date().toISOString(),
      });
    }

    if (patch.condition) don.condition = patch.condition;
    if (patch.size !== undefined) don.size = patch.size;
    if (patch.notes !== undefined) don.notes = patch.notes;
    if (patch.inspectionOutcome) {
      don.inspectionOutcome = patch.inspectionOutcome;
      don.inspectionVerifiedBy = actor.name;
    }

    this.appendAudit(
      actor,
      'DONATION_UPDATED',
      'Donation',
      don.id,
      `Updated batch ${don.batchCode} (${don.condition}, available: ${don.quantityAvailable})`
    );
    this.persistState();
    return don;
  }

  // --- SHELTER REQUESTS ---
  createShelterRequest(
    actor: User,
    input: {
      shelterId: string;
      itemType: ItemCategory;
      quantityRequested: number;
      priority: RequestPriority;
      requiredByDate: string;
      notes?: string;
    }
  ): ShelterRequest {
    this.requireRole(actor, ['ADMIN', 'SHELTER_COORDINATOR'], 'create shelter request');

    if (!Number.isInteger(input.quantityRequested) || input.quantityRequested <= 0) {
      throw new PlatformError('Requested quantity must be a positive integer.', 400);
    }

    const shelter = this.state.organisations.find(
      (o) => o.id === input.shelterId && o.type === 'SHELTER'
    );
    if (!shelter) throw new PlatformError('Shelter not found.', 404);
    if (actor.role === 'SHELTER_COORDINATOR' && actor.organisationId && actor.organisationId !== shelter.id) {
      throw new PlatformError('Permission denied: you can only submit requests for your own shelter.', 403);
    }
    if (shelter.approvalStatus !== 'APPROVED') {
      throw new PlatformError(
        'Shelter must be approved by an administrator before submitting requests.',
        403
      );
    }

    const req: ShelterRequest = {
      id: `REQ-${String(this.state.requests.length + 1).padStart(3, '0')}`,
      shelterId: shelter.id,
      shelterName: shelter.name,
      areaLabel: shelter.publicAreaLabel,
      itemType: input.itemType,
      quantityRequested: input.quantityRequested,
      quantityAllocated: 0,
      quantityDispatched: 0,
      quantityReceived: 0,
      priority: input.priority,
      requiredByDate: input.requiredByDate,
      status: 'OPEN',
      notes: input.notes?.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.state.requests.unshift(req);
    this.appendAudit(
      actor,
      'SHELTER_REQUEST_CREATED',
      'ShelterRequest',
      req.id,
      `Requested ${req.quantityRequested} ${req.itemType} (${req.priority}) for ${shelter.name}`
    );
    this.appendNotification(
      'ADMIN',
      input.priority === 'CRITICAL' ? 'CRITICAL_SHORTAGE' : 'SHELTER_REQUEST',
      `${input.priority} Request: ${shelter.name}`,
      `${req.quantityRequested} ${req.itemType.toLowerCase()} units needed by ${req.requiredByDate}.`,
      req.id
    );
    this.persistState();
    return req;
  }

  updateOrCancelShelterRequest(
    actor: User,
    requestId: string,
    input: {
      quantityRequested?: number;
      priority?: RequestPriority;
      requiredByDate?: string;
      cancel?: boolean;
    }
  ): ShelterRequest {
    this.requireRole(actor, ['ADMIN', 'SHELTER_COORDINATOR'], 'update shelter request');
    const req = this.state.requests.find((r) => r.id === requestId);
    if (!req) throw new PlatformError('Shelter request not found.', 404);
    if (actor.role === 'SHELTER_COORDINATOR' && actor.organisationId && actor.organisationId !== req.shelterId) {
      throw new PlatformError('Permission denied: request belongs to another shelter.', 403);
    }
    if (req.status === 'FULFILLED' || req.status === 'CANCELLED') {
      throw new PlatformError(`Cannot modify a ${req.status} request.`, 409);
    }

    if (input.cancel) {
      const releasableTasks = this.state.tasks.filter(
        (t) =>
          t.requestId === req.id &&
          (t.status === 'AVAILABLE' || t.status === 'CLAIMED')
      );
      for (const task of releasableTasks) {
        const don = this.state.donations.find((d) => d.id === task.donationId);
        const alloc = this.state.allocations.find((a) => a.id === task.allocationId);
        if (don && alloc) {
          don.quantityAvailable += task.quantity;
          don.quantityAllocated = Math.max(0, don.quantityAllocated - task.quantity);
          req.quantityAllocated = Math.max(0, req.quantityAllocated - task.quantity);
          alloc.status = 'CANCELLED';
          this.state.stockMovements.unshift({
            id: this.nextId('MOV', this.state.stockMovements),
            donationId: don.id,
            batchCode: don.batchCode,
            itemType: don.itemType,
            movementType: 'RELEASED',
            quantityDelta: task.quantity,
            balanceAfter: don.quantityAvailable,
            referenceId: req.id,
            actorId: actor.id,
            actorName: actor.name,
            note: `Released ${task.quantity} units after ${req.id} cancellation`,
            createdAt: new Date().toISOString(),
          });
        }
        if (task.volunteerId) {
          const vol = this.state.volunteers.find((v) => v.userId === task.volunteerId);
          if (vol) vol.activeTaskCount = Math.max(0, vol.activeTaskCount - 1);
        }
      }
      this.state.tasks = this.state.tasks.filter(
        (t) =>
          !(
            t.requestId === req.id &&
            (t.status === 'AVAILABLE' || t.status === 'CLAIMED')
          )
      );
      req.status = 'CANCELLED';
      req.updatedAt = new Date().toISOString();
      this.appendAudit(
        actor,
        'SHELTER_REQUEST_CANCELLED',
        'ShelterRequest',
        req.id,
        `Cancelled ${req.id}; released un-dispatched stock safely`
      );
      this.appendNotification(
        'ADMIN',
        'REQUIREMENT_CHANGED',
        `Request Cancelled: ${req.id}`,
        `${req.shelterName} cancelled ${req.id}. Un-dispatched stock returned to pool.`,
        req.id
      );
      this.persistState();
      return req;
    }

    if (input.quantityRequested !== undefined) {
      if (!Number.isInteger(input.quantityRequested) || input.quantityRequested <= 0) {
        throw new PlatformError('Quantity must be a positive integer.', 400);
      }
      if (input.quantityRequested < req.quantityDispatched) {
        throw new PlatformError(
          `Cannot reduce quantity below already dispatched units (${req.quantityDispatched}).`,
          409
        );
      }
      if (input.quantityRequested < req.quantityAllocated) {
        const excess = req.quantityAllocated - input.quantityRequested;
        const releasableTask = this.state.tasks.find(
          (t) =>
            t.requestId === req.id &&
            (t.status === 'AVAILABLE' || t.status === 'CLAIMED') &&
            t.quantity >= excess
        );
        if (!releasableTask) {
          throw new PlatformError(
            `Cannot reduce below allocated units (${req.quantityAllocated}) because tasks are already dispatched.`,
            409
          );
        }
        const don = this.state.donations.find((d) => d.id === releasableTask.donationId);
        const alloc = this.state.allocations.find(
          (a) => a.id === releasableTask.allocationId
        );
        if (don && alloc) {
          don.quantityAvailable += excess;
          don.quantityAllocated = Math.max(0, don.quantityAllocated - excess);
          releasableTask.quantity -= excess;
          alloc.quantityAllocated -= excess;
          req.quantityAllocated -= excess;
          this.state.stockMovements.unshift({
            id: this.nextId('MOV', this.state.stockMovements),
            donationId: don.id,
            batchCode: don.batchCode,
            itemType: don.itemType,
            movementType: 'RELEASED',
            quantityDelta: excess,
            balanceAfter: don.quantityAvailable,
            referenceId: req.id,
            actorId: actor.id,
            actorName: actor.name,
            note: `Released ${excess} units after ${req.id} quantity reduction`,
            createdAt: new Date().toISOString(),
          });
        }
      }
      req.quantityRequested = input.quantityRequested;
    }

    if (input.priority) req.priority = input.priority;
    if (input.requiredByDate) req.requiredByDate = input.requiredByDate;

    if (req.quantityAllocated >= req.quantityRequested) {
      req.status = req.quantityReceived >= req.quantityRequested ? 'FULFILLED' : 'ALLOCATED';
    } else if (req.quantityAllocated > 0) {
      req.status = 'PARTIALLY_ALLOCATED';
    } else {
      req.status = 'OPEN';
    }

    req.updatedAt = new Date().toISOString();
    this.appendAudit(
      actor,
      'SHELTER_REQUEST_UPDATED',
      'ShelterRequest',
      req.id,
      `Updated ${req.id} target quantity to ${req.quantityRequested} (${req.priority})`
    );
    this.appendNotification(
      'ADMIN',
      'REQUIREMENT_CHANGED',
      `Shelter Request Updated: ${req.id}`,
      `${req.shelterName} updated ${req.id} to ${req.quantityRequested} units (${req.priority}).`,
      req.id
    );
    this.persistState();
    return req;
  }

  // --- ALLOCATIONS & TASK CREATION ---
  allocateStock(
    actor: User,
    input: {
      requestId: string;
      donationId: string;
      quantity: number;
      reason?: string;
    }
  ): { allocation: Allocation; task: DeliveryTask } {
    this.requireRole(actor, ['ADMIN'], 'allocate stock');

    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw new PlatformError('Allocation quantity must be a positive integer.', 400);
    }

    const req = this.state.requests.find((r) => r.id === input.requestId);
    const don = this.state.donations.find((d) => d.id === input.donationId);
    if (!req) throw new PlatformError('Shelter request not found.', 404);
    if (!don) throw new PlatformError('Donation batch not found.', 404);
    if (req.status === 'CANCELLED' || req.status === 'FULFILLED') {
      throw new PlatformError(`Cannot allocate to a ${req.status} request.`, 409);
    }
    if (don.condition === 'DAMAGED') {
      throw new PlatformError('Cannot allocate DAMAGED donation batches.', 409);
    }
    if (don.itemType !== req.itemType) {
      throw new PlatformError(
        `Item mismatch: donation is ${don.itemType}, request needs ${req.itemType}.`,
        400
      );
    }

    const remainingNeed = req.quantityRequested - req.quantityAllocated;
    if (input.quantity > remainingNeed) {
      throw new PlatformError(
        `Allocation (${input.quantity}) exceeds remaining shelter requirement (${remainingNeed}).`,
        409
      );
    }
    if (input.quantity > don.quantityAvailable) {
      throw new PlatformError(
        `Allocation (${input.quantity}) exceeds available batch stock (${don.quantityAvailable}).`,
        409
      );
    }

    const centre = this.state.organisations.find((o) => o.id === don.centreId);
    const shelter = this.state.organisations.find((o) => o.id === req.shelterId);
    if (!centre || !shelter) {
      throw new PlatformError('Related centre or shelter organisation missing.', 404);
    }

    don.quantityAvailable -= input.quantity;
    don.quantityAllocated += input.quantity;
    req.quantityAllocated += input.quantity;
    req.status =
      req.quantityAllocated >= req.quantityRequested ? 'ALLOCATED' : 'PARTIALLY_ALLOCATED';
    req.updatedAt = new Date().toISOString();

    const allocation: Allocation = {
      id: `ALC-${String(this.state.allocations.length + 1).padStart(3, '0')}`,
      requestId: req.id,
      donationId: don.id,
      batchCode: don.batchCode,
      shelterId: shelter.id,
      shelterName: shelter.name,
      centreId: centre.id,
      centreName: centre.name,
      itemType: don.itemType,
      quantityAllocated: input.quantity,
      status: 'ACTIVE',
      reason:
        input.reason ||
        `Rule-matched allocation (${req.priority} priority, ${don.condition} stock)`,
      allocatedBy: actor.name,
      allocatedAt: new Date().toISOString(),
    };
    this.state.allocations.unshift(allocation);

    const taskSeq = this.state.tasks.length + 1;
    const taskId = `TSK-${String(taskSeq).padStart(3, '0')}`;
    const taskCode = `DLV-${1000 + taskSeq}`;
    const qrCodeValue = `BLANKETRUN:TASK:${taskId}:${don.id}`;
    const distanceKm = haversineDistanceKm(
      centre.latitude,
      centre.longitude,
      shelter.latitude,
      shelter.longitude
    );

    const task: DeliveryTask = {
      id: taskId,
      taskCode,
      allocationId: allocation.id,
      donationId: don.id,
      requestId: req.id,
      batchCode: don.batchCode,
      itemType: don.itemType,
      quantity: input.quantity,
      pickupCentreId: centre.id,
      pickupLocation: centre.name,
      pickupArea: centre.publicAreaLabel,
      pickupLat: centre.latitude,
      pickupLng: centre.longitude,
      destinationShelterId: shelter.id,
      destination: shelter.name,
      destinationArea: shelter.publicAreaLabel,
      destLat: shelter.latitude,
      destLng: shelter.longitude,
      distanceKm,
      urgency: req.priority,
      requiredByDate: req.requiredByDate,
      status: 'AVAILABLE',
      qrCodeValue,
      createdAt: new Date().toISOString(),
      version: 1,
    };
    this.state.tasks.unshift(task);

    this.state.stockMovements.unshift({
      id: this.nextId('MOV', this.state.stockMovements),
      donationId: don.id,
      batchCode: don.batchCode,
      itemType: don.itemType,
      movementType: 'ALLOCATED',
      quantityDelta: -input.quantity,
      balanceAfter: don.quantityAvailable,
      referenceId: allocation.id,
      actorId: actor.id,
      actorName: actor.name,
      note: `Allocated ${input.quantity} units to ${shelter.name} (${req.id}); task ${taskCode} created`,
      createdAt: new Date().toISOString(),
    });

    this.appendQrRecord(
      qrCodeValue,
      don.id,
      'ALLOCATED',
      actor,
      `${input.quantity} units allocated to ${shelter.name} (${taskCode})`,
      task.id
    );

    this.appendAudit(
      actor,
      'ALLOCATION_APPROVED',
      'Allocation',
      allocation.id,
      `Allocated ${input.quantity} ${don.itemType} from ${don.batchCode} to ${shelter.name}; created ${taskCode}`
    );

    this.appendNotification(
      'VOLUNTEER',
      'ALLOCATION_APPROVED',
      `New Delivery Task ${taskCode} (${req.priority})`,
      `${input.quantity} ${don.itemType.toLowerCase()} units ready at ${centre.name} -> ${shelter.publicAreaLabel}.`,
      task.id
    );

    this.persistState();
    return { allocation, task };
  }

  // --- CONCURRENCY-SAFE ATOMIC VOLUNTEER TASK CLAIM ---
  claimTask(actor: User, taskId: string, expectedVersion?: number): DeliveryTask {
    this.requireRole(actor, ['VOLUNTEER', 'ADMIN'], 'claim delivery task');
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) throw new PlatformError('Delivery task not found.', 404);

    if (task.status !== 'AVAILABLE' || task.volunteerId) {
      throw new PlatformError(
        `Task ${task.taskCode} is no longer available (already claimed by ${task.volunteerName || 'another volunteer'}).`,
        409
      );
    }
    if (expectedVersion !== undefined && task.version !== expectedVersion) {
      throw new PlatformError(
        `Task ${task.taskCode} state changed concurrently. Refresh and try again.`,
        409
      );
    }

    task.volunteerId = actor.id;
    task.volunteerName = actor.name;
    task.status = 'CLAIMED';
    task.claimedAt = new Date().toISOString();
    task.version += 1;

    const vol = this.state.volunteers.find((v) => v.userId === actor.id);
    if (vol) vol.activeTaskCount += 1;

    this.appendQrRecord(
      task.qrCodeValue,
      task.donationId,
      'VOLUNTEER_ASSIGNED',
      actor,
      `Task ${task.taskCode} claimed atomically by ${actor.name}`,
      task.id
    );

    this.appendAudit(
      actor,
      'TASK_CLAIMED',
      'DeliveryTask',
      task.id,
      `Volunteer ${actor.name} claimed ${task.taskCode}`
    );

    this.appendNotification(
      'CENTRE_STAFF',
      'TASK_ASSIGNED',
      `Volunteer Assigned: ${task.taskCode}`,
      `${actor.name} claimed pickup for ${task.quantity} ${task.itemType} at ${task.pickupLocation}.`,
      task.id
    );

    this.persistState();
    return task;
  }

  assignTaskByAdmin(actor: User, taskId: string, volunteerId: string): DeliveryTask {
    this.requireRole(actor, ['ADMIN'], 'assign or reassign volunteer');
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) throw new PlatformError('Delivery task not found.', 404);
    if (task.status === 'DELIVERED' || task.status === 'RECEIPT_CONFIRMED') {
      throw new PlatformError('Cannot reassign a completed delivery task.', 409);
    }
    const volUser = this.state.users.find(
      (u) => u.id === volunteerId && u.role === 'VOLUNTEER'
    );
    if (!volUser) throw new PlatformError('Volunteer user not found.', 404);

    if (task.volunteerId && task.volunteerId !== volunteerId) {
      const prevVol = this.state.volunteers.find((v) => v.userId === task.volunteerId);
      if (prevVol) prevVol.activeTaskCount = Math.max(0, prevVol.activeTaskCount - 1);
    }

    if (task.volunteerId !== volunteerId) {
      const nextVol = this.state.volunteers.find((v) => v.userId === volunteerId);
      if (nextVol) nextVol.activeTaskCount += 1;
    }

    task.volunteerId = volUser.id;
    task.volunteerName = volUser.name;
    if (task.status === 'AVAILABLE') {
      task.status = 'CLAIMED';
      task.claimedAt = new Date().toISOString();
    }
    task.version += 1;

    this.appendQrRecord(
      task.qrCodeValue,
      task.donationId,
      'VOLUNTEER_ASSIGNED',
      actor,
      `Admin assigned ${task.taskCode} to ${volUser.name}`,
      task.id
    );
    this.appendAudit(
      actor,
      'TASK_REASSIGNED',
      'DeliveryTask',
      task.id,
      `Assigned ${task.taskCode} to ${volUser.name}`
    );
    this.appendNotification(
      'VOLUNTEER',
      'TASK_ASSIGNED',
      `Task Assigned: ${task.taskCode}`,
      `Admin assigned ${task.taskCode} (${task.pickupLocation} -> ${task.destination}) to ${volUser.name}.`,
      task.id
    );
    this.persistState();
    return task;
  }

  releaseTask(actor: User, taskId: string): DeliveryTask {
    this.requireRole(actor, ['VOLUNTEER', 'ADMIN'], 'release delivery task');
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) throw new PlatformError('Delivery task not found.', 404);
    if (task.status !== 'CLAIMED') {
      throw new PlatformError(
        'Only CLAIMED tasks that have not yet been picked up can be released.',
        409
      );
    }
    if (actor.role === 'VOLUNTEER' && task.volunteerId !== actor.id) {
      throw new PlatformError('You can only release tasks assigned to you.', 403);
    }

    if (task.volunteerId) {
      const vol = this.state.volunteers.find((v) => v.userId === task.volunteerId);
      if (vol) vol.activeTaskCount = Math.max(0, vol.activeTaskCount - 1);
    }

    task.volunteerId = undefined;
    task.volunteerName = undefined;
    task.claimedAt = undefined;
    task.status = 'AVAILABLE';
    task.version += 1;

    this.appendAudit(
      actor,
      'TASK_RELEASED',
      'DeliveryTask',
      task.id,
      `Released ${task.taskCode} back to available volunteer pool`
    );
    this.persistState();
    return task;
  }

  updateTaskStatus(
    actor: User,
    taskId: string,
    nextStatus: Extract<TaskStatus, 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED'>,
    proofUrl?: string
  ): DeliveryTask {
    this.requireRole(actor, ['VOLUNTEER', 'CENTRE_STAFF', 'ADMIN'], 'update delivery status');
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) throw new PlatformError('Delivery task not found.', 404);

    if (actor.role === 'VOLUNTEER' && task.volunteerId !== actor.id) {
      throw new PlatformError('Unauthorized: task is assigned to another volunteer.', 403);
    }
    if (actor.role === 'CENTRE_STAFF' && actor.organisationId && task.pickupCentreId !== actor.organisationId) {
      throw new PlatformError('Unauthorized: task pickup belongs to another collection centre.', 403);
    }

    const allowedTransition: Record<TaskStatus, TaskStatus[]> = {
      AVAILABLE: [],
      CLAIMED: ['PICKED_UP'],
      PICKED_UP: ['IN_TRANSIT', 'DELIVERED'],
      IN_TRANSIT: ['DELIVERED'],
      DELIVERED: [],
      RECEIPT_CONFIRMED: [],
    };

    if (!allowedTransition[task.status].includes(nextStatus)) {
      throw new PlatformError(
        `Invalid status transition: ${task.status} -> ${nextStatus}.`,
        409
      );
    }

    const don = this.state.donations.find((d) => d.id === task.donationId);
    const req = this.state.requests.find((r) => r.id === task.requestId);
    const alloc = this.state.allocations.find((a) => a.id === task.allocationId);

    if (nextStatus === 'PICKED_UP') {
      task.pickedUpAt = new Date().toISOString();
      if (proofUrl) task.pickupProofUrl = proofUrl;

      if (don) {
        if (don.quantityAllocated < task.quantity) {
          throw new PlatformError('Insufficient allocated stock on batch for pickup.', 409);
        }
        don.quantityAllocated -= task.quantity;
        don.quantityDispatched += task.quantity;
        this.state.stockMovements.unshift({
          id: this.nextId('MOV', this.state.stockMovements),
          donationId: don.id,
          batchCode: don.batchCode,
          itemType: don.itemType,
          movementType: 'DISPATCHED',
          quantityDelta: 0,
          balanceAfter: don.quantityAvailable,
          referenceId: task.id,
          actorId: actor.id,
          actorName: actor.name,
          note: `Picked up ${task.quantity} units for ${task.taskCode}`,
          createdAt: new Date().toISOString(),
        });
      }
      if (req) {
        req.quantityDispatched += task.quantity;
        req.status = 'IN_TRANSIT';
        req.updatedAt = new Date().toISOString();
      }
      if (alloc) alloc.status = 'DISPATCHED';

      this.appendQrRecord(
        task.qrCodeValue,
        task.donationId,
        'PICKED_UP',
        actor,
        `Pickup confirmed for ${task.taskCode}`,
        task.id
      );
      this.appendNotification(
        'SHELTER_COORDINATOR',
        'PICKUP_CONFIRMED',
        `Dispatch Picked Up: ${task.taskCode}`,
        `${task.volunteerName || actor.name} picked up ${task.quantity} ${task.itemType} for ${task.destination}.`,
        task.id
      );
    }

    if (nextStatus === 'DELIVERED') {
      task.deliveredAt = new Date().toISOString();
      if (proofUrl) task.deliveryProofUrl = proofUrl;
      this.appendQrRecord(
        task.qrCodeValue,
        task.donationId,
        'DELIVERED',
        actor,
        `Delivered to ${task.destination}; awaiting shelter receipt confirmation`,
        task.id
      );
      this.appendNotification(
        'SHELTER_COORDINATOR',
        'DELIVERY_CONFIRMED',
        `Arrival Ready for Confirmation: ${task.taskCode}`,
        `${task.quantity} ${task.itemType} arrived at ${task.destination}. Please confirm receipt.`,
        task.id
      );
    }

    task.status = nextStatus;
    task.version += 1;

    this.appendAudit(
      actor,
      'TASK_STATUS_UPDATED',
      'DeliveryTask',
      task.id,
      `Task ${task.taskCode} transitioned to ${nextStatus}`
    );
    this.persistState();
    return task;
  }

  confirmDeliveryReceipt(
    actor: User,
    taskId: string,
    input: {
      receivedQuantity: number;
      damagedOrMissingNotes?: string;
    }
  ): DeliveryTask {
    this.requireRole(actor, ['SHELTER_COORDINATOR', 'ADMIN'], 'confirm delivery receipt');
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) throw new PlatformError('Delivery task not found.', 404);
    if (actor.role === 'SHELTER_COORDINATOR' && actor.organisationId && task.destinationShelterId !== actor.organisationId) {
      throw new PlatformError('Unauthorized: delivery belongs to another shelter.', 403);
    }
    if (task.status !== 'DELIVERED') {
      throw new PlatformError(
        'Delivery receipt can only be confirmed once task status is DELIVERED.',
        409
      );
    }

    if (
      !Number.isInteger(input.receivedQuantity) ||
      input.receivedQuantity < 0 ||
      input.receivedQuantity > task.quantity
    ) {
      throw new PlatformError(
        `Received quantity must be between 0 and ${task.quantity}.`,
        400
      );
    }

    const don = this.state.donations.find((d) => d.id === task.donationId);
    const req = this.state.requests.find((r) => r.id === task.requestId);
    const alloc = this.state.allocations.find((a) => a.id === task.allocationId);
    const shelter = this.state.organisations.find((o) => o.id === task.destinationShelterId);

    if (don) {
      don.quantityDispatched = Math.max(0, don.quantityDispatched - task.quantity);
      don.quantityDelivered += input.receivedQuantity;
      this.state.stockMovements.unshift({
        id: this.nextId('MOV', this.state.stockMovements),
        donationId: don.id,
        batchCode: don.batchCode,
        itemType: don.itemType,
        movementType: 'DELIVERED',
        quantityDelta: 0,
        balanceAfter: don.quantityAvailable,
        referenceId: task.id,
        actorId: actor.id,
        actorName: actor.name,
        note: `Receipt confirmed: ${input.receivedQuantity}/${task.quantity} units at ${task.destination}`,
        createdAt: new Date().toISOString(),
      });
    }

    if (req) {
      req.quantityReceived += input.receivedQuantity;
      if (input.damagedOrMissingNotes) {
        req.damagedOrMissingNotes = input.damagedOrMissingNotes;
      }
      if (req.quantityReceived >= req.quantityRequested) {
        req.status = 'FULFILLED';
      }
      req.updatedAt = new Date().toISOString();
    }

    if (alloc) alloc.status = 'COMPLETED';
    if (shelter) {
      shelter.currentShelterStock = (shelter.currentShelterStock ?? 0) + input.receivedQuantity;
    }

    if (task.volunteerId) {
      const vol = this.state.volunteers.find((v) => v.userId === task.volunteerId);
      if (vol) {
        vol.activeTaskCount = Math.max(0, vol.activeTaskCount - 1);
        vol.completedDeliveries += 1;
      }
    }

    task.status = 'RECEIPT_CONFIRMED';
    task.confirmedAt = new Date().toISOString();
    task.version += 1;

    this.appendQrRecord(
      task.qrCodeValue,
      task.donationId,
      'RECEIPT_CONFIRMED',
      actor,
      `Shelter confirmed ${input.receivedQuantity}/${task.quantity} units${input.damagedOrMissingNotes ? ` (Note: ${input.damagedOrMissingNotes})` : ''
      }`,
      task.id
    );

    this.appendAudit(
      actor,
      'DELIVERY_RECEIPT_CONFIRMED',
      'DeliveryTask',
      task.id,
      `Confirmed ${input.receivedQuantity}/${task.quantity} units for ${task.taskCode} at ${task.destination}`
    );

    this.appendNotification(
      'ADMIN',
      'DELIVERY_CONFIRMED',
      `Delivery Receipt Confirmed: ${task.taskCode}`,
      `${task.destination} confirmed ${input.receivedQuantity}/${task.quantity} units.`,
      task.id
    );

    this.persistState();
    return task;
  }

  // --- QR HANDOVER SCANNER ---
  scanQrAndAdvance(
    actor: User,
    qrCodeValue: string,
    notes?: string
  ): { task?: DeliveryTask; donation?: Donation; message: string } {
    const trimmed = qrCodeValue.trim();
    const task = this.state.tasks.find((t) => t.qrCodeValue === trimmed || t.taskCode === trimmed);
    if (task) {
      if (task.status === 'CLAIMED') {
        if (actor.role !== 'VOLUNTEER' && actor.role !== 'CENTRE_STAFF' && actor.role !== 'ADMIN') {
          throw new PlatformError('Unauthorized role for pickup QR scan.', 403);
        }
        if (actor.role === 'VOLUNTEER' && task.volunteerId !== actor.id) {
          throw new PlatformError('Unauthorized: only the assigned volunteer can scan pickup.', 403);
        }
        if (actor.role === 'CENTRE_STAFF' && actor.organisationId && task.pickupCentreId !== actor.organisationId) {
          throw new PlatformError('Unauthorized: batch pickup belongs to another collection centre.', 403);
        }
        this.updateTaskStatus(actor, task.id, 'PICKED_UP');
        return { task, message: `QR verified: ${task.taskCode} marked PICKED_UP.` };
      }
      if (task.status === 'PICKED_UP' || task.status === 'IN_TRANSIT') {
        if (actor.role !== 'VOLUNTEER' && actor.role !== 'ADMIN') {
          throw new PlatformError('Unauthorized role for delivery QR scan.', 403);
        }
        if (actor.role === 'VOLUNTEER' && task.volunteerId !== actor.id) {
          throw new PlatformError('Unauthorized: only the assigned volunteer can mark delivered.', 403);
        }
        this.updateTaskStatus(actor, task.id, 'DELIVERED');
        return { task, message: `QR verified: ${task.taskCode} marked DELIVERED.` };
      }
      if (task.status === 'DELIVERED') {
        if (actor.role !== 'SHELTER_COORDINATOR' && actor.role !== 'ADMIN') {
          throw new PlatformError(
            'Unauthorized: only Shelter Coordinator or Admin can confirm final receipt.',
            403
          );
        }
        this.confirmDeliveryReceipt(actor, task.id, {
          receivedQuantity: task.quantity,
          damagedOrMissingNotes: notes,
        });
        return { task, message: `QR verified: ${task.taskCode} receipt confirmed.` };
      }
      return {
        task,
        message: `QR scanned for ${task.taskCode}. Current status is ${task.status} (no automatic transition).`,
      };
    }

    const donation = this.state.donations.find(
      (d) => d.qrCodeValue === trimmed || d.batchCode === trimmed
    );
    if (donation) {
      return {
        donation,
        message: `Batch ${donation.batchCode} located (${donation.quantityAvailable} available of ${donation.quantityReceived}).`,
      };
    }

    throw new PlatformError('No matching batch or delivery task found for scanned QR code.', 404);
  }

  // --- VOLUNTEER PROFILE ---
  updateVolunteerAvailability(
    actor: User,
    input: { isAvailable: boolean; preferredAreas: string[]; vehicleType: VolunteerProfile['vehicleType'] }
  ): VolunteerProfile {
    this.requireRole(actor, ['VOLUNTEER', 'ADMIN'], 'update volunteer availability');
    let profile = this.state.volunteers.find((v) => v.userId === actor.id);
    if (!profile) {
      profile = {
        userId: actor.id,
        name: actor.name,
        isAvailable: input.isAvailable,
        preferredAreas: input.preferredAreas,
        activeTaskCount: 0,
        completedDeliveries: 0,
        baseLatitude: 40.742,
        baseLongitude: -73.982,
        vehicleType: input.vehicleType,
      };
      this.state.volunteers.push(profile);
    } else {
      profile.isAvailable = input.isAvailable;
      profile.preferredAreas = input.preferredAreas;
      profile.vehicleType = input.vehicleType;
    }
    this.persistState();
    return profile;
  }

  // --- NOTIFICATIONS ---
  markNotificationRead(notificationId: string) {
    const n = this.state.notifications.find((item) => item.id === notificationId);
    if (n) {
      n.read = true;
      this.persistState();
    }
  }

  markAllNotificationsRead(role: UserRole) {
    this.state.notifications.forEach((n) => {
      if (n.recipientRole === role || n.recipientRole === 'ALL' || role === 'ADMIN') {
        n.read = true;
      }
    });
    this.persistState();
  }
}

export const platformEngine = new LocalCoordinationEngine(true);
