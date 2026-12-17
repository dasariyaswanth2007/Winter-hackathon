export type UserRole =
  | 'ADMIN'
  | 'CENTRE_STAFF'
  | 'SHELTER_COORDINATOR'
  | 'VOLUNTEER';

export type UserStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED';

export type OrganisationType = 'COLLECTION_CENTRE' | 'SHELTER';

export type ApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

export type ItemCategory =
  | 'BLANKET'
  | 'JACKET'
  | 'SWEATER'
  | 'WINTER_CLOTHING'
  | 'THERMAL_KIT';

export type ItemCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';

export type RequestPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type RequestStatus =
  | 'OPEN'
  | 'PARTIALLY_ALLOCATED'
  | 'ALLOCATED'
  | 'IN_TRANSIT'
  | 'FULFILLED'
  | 'CANCELLED';

export type TaskStatus =
  | 'AVAILABLE'
  | 'CLAIMED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'RECEIPT_CONFIRMED';

export type MovementType =
  | 'RECEIVED'
  | 'ALLOCATED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'RELEASED'
  | 'ADJUSTMENT'
  | 'DAMAGED_REPORT';

export type JourneyStage =
  | 'REGISTERED'
  | 'ALLOCATED'
  | 'VOLUNTEER_ASSIGNED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'RECEIPT_CONFIRMED';

export type NotificationType =
  | 'SHELTER_REQUEST'
  | 'DONATION_REGISTERED'
  | 'ALLOCATION_APPROVED'
  | 'TASK_ASSIGNED'
  | 'PICKUP_CONFIRMED'
  | 'DELIVERY_CONFIRMED'
  | 'REQUIREMENT_CHANGED'
  | 'CRITICAL_SHORTAGE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  organisationId?: string;
  organisationName?: string;
  serviceAreas?: string[];
  phoneMasked?: string;
  createdAt: string;
}

export interface Organisation {
  id: string;
  name: string;
  type: OrganisationType;
  address: string;
  publicAreaLabel: string;
  city: string;
  latitude: number;
  longitude: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  capacityOrStockTarget: number;
  currentShelterStock?: number;
  verifiedBeneficiariesAssisted?: number;
  isPrivateAddress?: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
}

export interface Donation {
  id: string;
  batchCode: string;
  itemType: ItemCategory;
  condition: ItemCondition;
  size?: string;
  quantityReceived: number;
  quantityAvailable: number;
  quantityAllocated: number;
  quantityDispatched: number;
  quantityDelivered: number;
  centreId: string;
  centreName: string;
  receivedDate: string;
  photoUrl?: string;
  qrCodeValue: string;
  inspectionOutcome?: 'POTENTIALLY_USABLE' | 'POSSIBLE_DAMAGE' | 'MANUAL_INSPECTION_REQUIRED';
  inspectionVerifiedBy?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface ShelterRequest {
  id: string;
  shelterId: string;
  shelterName: string;
  areaLabel: string;
  itemType: ItemCategory;
  quantityRequested: number;
  quantityAllocated: number;
  quantityDispatched: number;
  quantityReceived: number;
  priority: RequestPriority;
  requiredByDate: string;
  status: RequestStatus;
  notes?: string;
  damagedOrMissingNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Allocation {
  id: string;
  requestId: string;
  donationId: string;
  batchCode: string;
  shelterId: string;
  shelterName: string;
  centreId: string;
  centreName: string;
  itemType: ItemCategory;
  quantityAllocated: number;
  status: 'ACTIVE' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED';
  reason: string;
  allocatedBy: string;
  allocatedAt: string;
}

export interface DeliveryTask {
  id: string;
  taskCode: string;
  allocationId: string;
  donationId: string;
  requestId: string;
  batchCode: string;
  itemType: ItemCategory;
  quantity: number;
  pickupCentreId: string;
  pickupLocation: string;
  pickupArea: string;
  pickupLat: number;
  pickupLng: number;
  destinationShelterId: string;
  destination: string;
  destinationArea: string;
  destLat: number;
  destLng: number;
  distanceKm: number;
  urgency: RequestPriority;
  requiredByDate: string;
  volunteerId?: string;
  volunteerName?: string;
  status: TaskStatus;
  qrCodeValue: string;
  pickupProofUrl?: string;
  deliveryProofUrl?: string;
  claimedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  confirmedAt?: string;
  createdAt: string;
  version: number;
}

export interface StockMovement {
  id: string;
  donationId: string;
  batchCode: string;
  itemType: ItemCategory;
  movementType: MovementType;
  quantityDelta: number;
  balanceAfter: number;
  referenceId: string;
  actorId: string;
  actorName: string;
  note: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientRole: UserRole | 'ALL';
  recipientUserId?: string;
  type: NotificationType;
  title: string;
  message: string;
  channel: 'IN_APP' | 'SQS_SNS';
  deliveryState: 'SENT_IN_APP' | 'DISPATCHED_TO_SNS' | 'QUEUED_NO_SNS_TARGET';
  read: boolean;
  referenceId?: string;
  createdAt: string;
}

export interface QrHandoverRecord {
  id: string;
  qrCodeValue: string;
  donationId: string;
  taskId?: string;
  stage: JourneyStage;
  scannedById: string;
  scannedByName: string;
  scannedByRole: UserRole;
  notes: string;
  timestamp: string;
}

export interface VolunteerProfile {
  userId: string;
  name: string;
  isAvailable: boolean;
  preferredAreas: string[];
  activeTaskCount: number;
  completedDeliveries: number;
  baseLatitude: number;
  baseLongitude: number;
  vehicleType: 'BIKE' | 'CAR' | 'VAN';
}

export interface MatchingSuggestion {
  id: string;
  requestId: string;
  shelterId: string;
  shelterName: string;
  donationId: string;
  batchCode: string;
  centreId: string;
  centreName: string;
  itemType: ItemCategory;
  condition: ItemCondition;
  availableQuantity: number;
  remainingNeed: number;
  suggestedQuantity: number;
  distanceKm: number;
  priorityScore: number;
  priority: RequestPriority;
  requiredByDate: string;
  reasons: string[];
}

export interface WinterRiskAssessment {
  shelterId: string;
  shelterName: string;
  areaLabel: string;
  city: string;
  latitude: number;
  longitude: number;
  riskScore: number;
  category: 'CRITICAL' | 'HIGH' | 'NORMAL';
  unfulfilledDemand: number;
  shelterStockShortage: number;
  highestUrgency: RequestPriority;
  minDaysRemaining: number | null;
  weatherStatus: 'UNAVAILABLE' | 'CONFIGURED';
  weatherNote: string;
  contributingFactors: {
    label: string;
    points: number;
    detail: string;
  }[];
  recommendedAction: string;
}

export interface VolunteerRecommendation {
  volunteerId: string;
  volunteerName: string;
  vehicleType: 'BIKE' | 'CAR' | 'VAN';
  distanceKm: number;
  activeTaskCount: number;
  completedDeliveries: number;
  score: number;
  reasons: string[];
}
