import {
  Donation,
  ItemCondition,
  MatchingSuggestion,
  Organisation,
  RequestPriority,
  ShelterRequest,
  DeliveryTask,
  VolunteerProfile,
  VolunteerRecommendation,
  WinterRiskAssessment,
} from '../types/domain';

const PRIORITY_WEIGHT: Record<RequestPriority, number> = {
  CRITICAL: 40,
  HIGH: 30,
  MEDIUM: 18,
  LOW: 10,
};

const CONDITION_BONUS: Record<ItemCondition, number> = {
  NEW: 10,
  GOOD: 7,
  FAIR: 4,
  DAMAGED: 0,
};

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function generateMatchingSuggestions(
  donations: Donation[],
  requests: ShelterRequest[],
  organisations: Organisation[]
): MatchingSuggestion[] {
  const orgMap = new Map(organisations.map((o) => [o.id, o]));
  const suggestions: MatchingSuggestion[] = [];

  const openRequests = requests.filter(
    (r) =>
      r.status !== 'CANCELLED' &&
      r.status !== 'FULFILLED' &&
      r.quantityRequested - r.quantityAllocated > 0
  );

  const usableDonations = donations.filter(
    (d) => d.quantityAvailable > 0 && d.condition !== 'DAMAGED'
  );

  for (const req of openRequests) {
    const shelter = orgMap.get(req.shelterId);
    if (!shelter || shelter.approvalStatus !== 'APPROVED') continue;

    const remainingNeed = req.quantityRequested - req.quantityAllocated;
    const daysLeft = daysUntil(req.requiredByDate);

    for (const don of usableDonations) {
      if (don.itemType !== req.itemType) continue;
      const centre = orgMap.get(don.centreId);
      if (!centre || centre.approvalStatus !== 'APPROVED') continue;

      const distanceKm = haversineDistanceKm(
        centre.latitude,
        centre.longitude,
        shelter.latitude,
        shelter.longitude
      );
      const suggestedQuantity = Math.min(don.quantityAvailable, remainingNeed);
      if (suggestedQuantity <= 0) continue;

      const priorityPts = PRIORITY_WEIGHT[req.priority];
      const urgencyTimePts =
        daysLeft <= 0 ? 25 : daysLeft <= 1 ? 22 : daysLeft <= 3 ? 16 : daysLeft <= 7 ? 10 : 4;
      const proximityPts = Math.max(0, Math.round(20 - distanceKm * 1.8));
      const conditionPts = CONDITION_BONUS[don.condition];
      const fullCoverBonus = don.quantityAvailable >= remainingNeed ? 5 : 0;

      const priorityScore = Math.min(
        100,
        priorityPts + urgencyTimePts + proximityPts + conditionPts + fullCoverBonus
      );

      const reasons: string[] = [
        `${req.priority} priority request (${remainingNeed} units remaining)`,
        `Exact item match: ${don.itemType.replace('_', ' ')} (${don.condition} condition)`,
        `Distance ${distanceKm} km from ${centre.name} to ${shelter.publicAreaLabel}`,
        daysLeft <= 1
          ? `Urgent deadline: ${daysLeft <= 0 ? 'due immediately' : 'due within 24h'}`
          : `Required within ${daysLeft} days`,
      ];

      if (don.quantityAvailable >= remainingNeed) {
        reasons.push(`Single batch covers 100% of remaining requirement`);
      } else {
        reasons.push(
          `Partial allocation covers ${suggestedQuantity} of ${remainingNeed} needed units`
        );
      }

      suggestions.push({
        id: `SUG-${req.id}-${don.id}`,
        requestId: req.id,
        shelterId: shelter.id,
        shelterName: shelter.name,
        donationId: don.id,
        batchCode: don.batchCode,
        centreId: centre.id,
        centreName: centre.name,
        itemType: req.itemType,
        condition: don.condition,
        availableQuantity: don.quantityAvailable,
        remainingNeed,
        suggestedQuantity,
        distanceKm,
        priorityScore,
        priority: req.priority,
        requiredByDate: req.requiredByDate,
        reasons,
      });
    }
  }

  return suggestions.sort((a, b) => b.priorityScore - a.priorityScore);
}

export function computeWinterRiskAssessments(
  organisations: Organisation[],
  requests: ShelterRequest[],
  weatherConfigured: boolean
): WinterRiskAssessment[] {
  const shelters = organisations.filter(
    (o) => o.type === 'SHELTER' && o.approvalStatus === 'APPROVED'
  );

  const priorityRank: Record<RequestPriority, number> = {
    CRITICAL: 4,
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
  };

  return shelters
    .map((shelter) => {
      const shelterReqs = requests.filter(
        (r) =>
          r.shelterId === shelter.id &&
          r.status !== 'CANCELLED' &&
          r.status !== 'FULFILLED'
      );

      const unfulfilledDemand = shelterReqs.reduce(
        (sum, r) => sum + Math.max(0, r.quantityRequested - r.quantityAllocated),
        0
      );

      const currentStock = shelter.currentShelterStock ?? 0;
      const targetStock = shelter.capacityOrStockTarget || 100;
      const shelterStockShortage = Math.max(0, targetStock - currentStock);
      const shortageRatio = Math.min(1, shelterStockShortage / targetStock);

      let highestUrgency: RequestPriority = 'LOW';
      let minDaysRemaining: number | null = null;

      for (const r of shelterReqs) {
        if (priorityRank[r.priority] > priorityRank[highestUrgency]) {
          highestUrgency = r.priority;
        }
        const d = daysUntil(r.requiredByDate);
        if (minDaysRemaining === null || d < minDaysRemaining) {
          minDaysRemaining = d;
        }
      }

      const demandPoints = Math.min(30, Math.round(unfulfilledDemand * 0.45));
      const shortagePoints = Math.round(shortageRatio * 25);
      const urgencyPoints =
        shelterReqs.length === 0
          ? 0
          : highestUrgency === 'CRITICAL'
            ? 25
            : highestUrgency === 'HIGH'
              ? 18
              : highestUrgency === 'MEDIUM'
                ? 10
                : 4;
      const deadlinePoints =
        minDaysRemaining === null
          ? 0
          : minDaysRemaining <= 1
            ? 20
            : minDaysRemaining <= 3
              ? 14
              : minDaysRemaining <= 7
                ? 8
                : 2;

      const riskScore = Math.min(
        100,
        demandPoints + shortagePoints + urgencyPoints + deadlinePoints
      );

      const category: WinterRiskAssessment['category'] =
        riskScore >= 70 ? 'CRITICAL' : riskScore >= 45 ? 'HIGH' : 'NORMAL';

      const contributingFactors = [
        {
          label: 'Unfulfilled Demand',
          points: demandPoints,
          detail: `${unfulfilledDemand} units still unallocated across ${shelterReqs.length} open request(s)`,
        },
        {
          label: 'Shelter Stock Shortage',
          points: shortagePoints,
          detail: `${currentStock}/${targetStock} units on hand (${Math.round(shortageRatio * 100)}% deficit)`,
        },
        {
          label: 'Request Urgency',
          points: urgencyPoints,
          detail:
            shelterReqs.length > 0
              ? `Highest active request priority: ${highestUrgency}`
              : 'No active open requests',
        },
        {
          label: 'Required-By Window',
          points: deadlinePoints,
          detail:
            minDaysRemaining !== null
              ? `${minDaysRemaining <= 0 ? 'Due immediately' : `${minDaysRemaining} day(s) remaining`}`
              : 'No pending delivery deadline',
        },
      ];

      const recommendedAction =
        category === 'CRITICAL'
          ? 'Immediate allocation & priority volunteer dispatch required.'
          : category === 'HIGH'
            ? 'Schedule matching allocation within next 24 hours.'
            : 'Monitor stock levels; normal fulfillment cadence.';

      return {
        shelterId: shelter.id,
        shelterName: shelter.name,
        areaLabel: shelter.publicAreaLabel,
        city: shelter.city,
        latitude: shelter.latitude,
        longitude: shelter.longitude,
        riskScore,
        category,
        unfulfilledDemand,
        shelterStockShortage,
        highestUrgency,
        minDaysRemaining,
        weatherStatus: weatherConfigured ? ('CONFIGURED' as const) : ('UNAVAILABLE' as const),
        weatherNote: weatherConfigured
          ? 'Verified weather feed active.'
          : 'Weather provider unavailable — risk score calculated from verified demand, stock deficit, urgency, and deadlines.',
        contributingFactors,
        recommendedAction,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);
}

export function recommendVolunteersForTask(
  task: DeliveryTask,
  volunteers: VolunteerProfile[]
): VolunteerRecommendation[] {
  return volunteers
    .filter((v) => v.isAvailable)
    .map((vol) => {
      const distanceKm = haversineDistanceKm(
        vol.baseLatitude,
        vol.baseLongitude,
        task.pickupLat,
        task.pickupLng
      );

      const areaMatch =
        vol.preferredAreas.includes(task.pickupArea) ||
        vol.preferredAreas.includes(task.destinationArea);

      const proximityPts = Math.max(0, Math.round(35 - distanceKm * 3.5));
      const areaPts = areaMatch ? 25 : 0;
      const workloadPts = Math.max(0, 25 - vol.activeTaskCount * 12);
      const vehiclePts =
        task.quantity >= 40
          ? vol.vehicleType === 'VAN'
            ? 15
            : vol.vehicleType === 'CAR'
              ? 10
              : 2
          : 10;

      const score = Math.min(100, proximityPts + areaPts + workloadPts + vehiclePts);
      const reasons: string[] = [
        `${distanceKm} km from pickup point (${task.pickupArea})`,
        areaMatch
          ? `Covers preferred service area (${task.destinationArea})`
          : `Outside primary area, available for cross-zone support`,
        vol.activeTaskCount === 0
          ? 'Zero active tasks (immediate capacity)'
          : `${vol.activeTaskCount} active task(s) in queue`,
        `Vehicle: ${vol.vehicleType} (${task.quantity} units)`,
      ];

      return {
        volunteerId: vol.userId,
        volunteerName: vol.name,
        vehicleType: vol.vehicleType,
        distanceKm,
        activeTaskCount: vol.activeTaskCount,
        completedDeliveries: vol.completedDeliveries,
        score,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score);
}
