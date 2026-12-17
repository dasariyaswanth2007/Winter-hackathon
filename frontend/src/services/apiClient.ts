import { env } from '../config/env';
import {
  Allocation,
  AppNotification,
  ApprovalStatus,
  DeliveryTask,
  Donation,
  ItemCategory,
  ItemCondition,
  Organisation,
  OrganisationType,
  RequestPriority,
  ShelterRequest,
  User,
  UserRole,
  VolunteerProfile,
} from '../types/domain';
import { platformEngine, PlatformState } from './platformStore';

class ApiService {
  private getAuthHeaders(actor?: User | null): HeadersInit {
    const token =
      typeof window !== 'undefined'
        ? window.sessionStorage.getItem('blanket_run_jwt')
        : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(actor ? { 'X-Actor-Id': actor.id, 'X-Actor-Role': actor.role } : {}),
    };
  }

  private async requestJson<T>(
    path: string,
    init?: RequestInit,
    actor?: User | null
  ): Promise<T> {
    const res = await fetch(`${env.apiBaseUrl}${path}`, {
      ...init,
      headers: {
        ...this.getAuthHeaders(actor),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(errBody.message || `API request failed (${res.status})`);
    }
    if (res.status === 204) return undefined as T;
    return res.json();
  }

  async getSnapshot(actor?: User | null): Promise<PlatformState> {
    if (env.apiMode === 'local') {
      return { ...platformEngine.getState() };
    }
    return this.requestJson<PlatformState>('/bootstrap', undefined, actor);
  }

  async login(email: string, password: string): Promise<{ user: User; token?: string }> {
    if (env.apiMode === 'local') {
      const user = platformEngine.loginUser(email, password);
      return { user };
    }
    return this.requestJson<{ user: User; token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async registerUser(input: {
    name: string;
    email: string;
    password: string;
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
  }): Promise<{ user: User; organisation?: Organisation; token?: string }> {
    if (env.apiMode === 'local') {
      return platformEngine.registerUser(input);
    }
    return this.requestJson<{ user: User; organisation?: Organisation; token?: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(input) }
    );
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    if (env.apiMode === 'local') {
      const exists = platformEngine
        .getState()
        .users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!exists) {
        throw new Error('No registered account matched that email.');
      }
      return {
        message: `Local mode verified account ${email}. Connect Amazon Cognito to dispatch reset emails.`,
      };
    }
    return this.requestJson<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async updateProfile(
    actor: User,
    patch: { name: string; serviceAreas?: string[] }
  ): Promise<User> {
    if (env.apiMode === 'local') {
      return platformEngine.updateUserProfile(actor.id, patch);
    }
    return this.requestJson<User>(
      '/auth/profile',
      { method: 'PATCH', body: JSON.stringify(patch) },
      actor
    );
  }

  async registerDonation(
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
  ): Promise<Donation> {
    if (env.apiMode === 'local') {
      return platformEngine.registerDonation(actor, input);
    }
    return this.requestJson<Donation>(
      '/donations',
      { method: 'POST', body: JSON.stringify(input) },
      actor
    );
  }

  async updateDonation(
    actor: User,
    donationId: string,
    patch: Parameters<typeof platformEngine.updateDonation>[2]
  ): Promise<Donation> {
    if (env.apiMode === 'local') {
      return platformEngine.updateDonation(actor, donationId, patch);
    }
    return this.requestJson<Donation>(
      `/donations/${donationId}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      actor
    );
  }

  async createShelterRequest(
    actor: User,
    input: {
      shelterId: string;
      itemType: ItemCategory;
      quantityRequested: number;
      priority: RequestPriority;
      requiredByDate: string;
      notes?: string;
    }
  ): Promise<ShelterRequest> {
    if (env.apiMode === 'local') {
      return platformEngine.createShelterRequest(actor, input);
    }
    return this.requestJson<ShelterRequest>(
      '/shelter-requests',
      { method: 'POST', body: JSON.stringify(input) },
      actor
    );
  }

  async updateOrCancelShelterRequest(
    actor: User,
    requestId: string,
    input: Parameters<typeof platformEngine.updateOrCancelShelterRequest>[2]
  ): Promise<ShelterRequest> {
    if (env.apiMode === 'local') {
      return platformEngine.updateOrCancelShelterRequest(actor, requestId, input);
    }
    return this.requestJson<ShelterRequest>(
      `/shelter-requests/${requestId}`,
      { method: 'PATCH', body: JSON.stringify(input) },
      actor
    );
  }

  async allocateStock(
    actor: User,
    input: {
      requestId: string;
      donationId: string;
      quantity: number;
      reason?: string;
    }
  ): Promise<{ allocation: Allocation; task: DeliveryTask }> {
    if (env.apiMode === 'local') {
      return platformEngine.allocateStock(actor, input);
    }
    return this.requestJson<{ allocation: Allocation; task: DeliveryTask }>(
      '/allocations',
      { method: 'POST', body: JSON.stringify(input) },
      actor
    );
  }

  async claimTask(actor: User, taskId: string, expectedVersion?: number): Promise<DeliveryTask> {
    if (env.apiMode === 'local') {
      return platformEngine.claimTask(actor, taskId, expectedVersion);
    }
    return this.requestJson<DeliveryTask>(
      `/tasks/${taskId}/claim`,
      { method: 'POST', body: JSON.stringify({ expectedVersion }) },
      actor
    );
  }

  async assignTaskByAdmin(actor: User, taskId: string, volunteerId: string) {
    if (env.apiMode === 'local') {
      return platformEngine.assignTaskByAdmin(actor, taskId, volunteerId);
    }
    return this.requestJson<DeliveryTask>(
      `/tasks/${taskId}/assign`,
      { method: 'POST', body: JSON.stringify({ volunteerId }) },
      actor
    );
  }

  async releaseTask(actor: User, taskId: string) {
    if (env.apiMode === 'local') {
      return platformEngine.releaseTask(actor, taskId);
    }
    return this.requestJson<DeliveryTask>(
      `/tasks/${taskId}/release`,
      { method: 'POST' },
      actor
    );
  }

  async updateTaskStatus(
    actor: User,
    taskId: string,
    status: 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED',
    proofUrl?: string
  ) {
    if (env.apiMode === 'local') {
      return platformEngine.updateTaskStatus(actor, taskId, status, proofUrl);
    }
    return this.requestJson<DeliveryTask>(
      `/tasks/${taskId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, proofUrl }) },
      actor
    );
  }

  async confirmDeliveryReceipt(
    actor: User,
    taskId: string,
    input: { receivedQuantity: number; damagedOrMissingNotes?: string }
  ) {
    if (env.apiMode === 'local') {
      return platformEngine.confirmDeliveryReceipt(actor, taskId, input);
    }
    return this.requestJson<DeliveryTask>(
      `/deliveries/${taskId}/confirm`,
      { method: 'POST', body: JSON.stringify(input) },
      actor
    );
  }

  async scanQrAndAdvance(actor: User, qrCodeValue: string, notes?: string) {
    if (env.apiMode === 'local') {
      return platformEngine.scanQrAndAdvance(actor, qrCodeValue, notes);
    }
    return this.requestJson<{ task?: DeliveryTask; donation?: Donation; message: string }>(
      '/qr/scan',
      { method: 'POST', body: JSON.stringify({ qrCodeValue, notes }) },
      actor
    );
  }

  async updateOrganisationApproval(actor: User, orgId: string, status: ApprovalStatus) {
    if (env.apiMode === 'local') {
      return platformEngine.updateOrganisationApproval(actor, orgId, status);
    }
    return this.requestJson<Organisation>(
      `/organisations/${orgId}/approval`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      actor
    );
  }

  async updateUserStatus(actor: User, userId: string, status: User['status']) {
    if (env.apiMode === 'local') {
      return platformEngine.updateUserStatus(actor, userId, status);
    }
    return this.requestJson<User>(
      `/users/${userId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      actor
    );
  }

  async updateVolunteerAvailability(
    actor: User,
    input: {
      isAvailable: boolean;
      preferredAreas: string[];
      vehicleType: VolunteerProfile['vehicleType'];
    }
  ) {
    if (env.apiMode === 'local') {
      return platformEngine.updateVolunteerAvailability(actor, input);
    }
    return this.requestJson<VolunteerProfile>(
      '/volunteers/availability',
      { method: 'PATCH', body: JSON.stringify(input) },
      actor
    );
  }

  async markNotificationRead(actor: User, notificationId: string): Promise<void> {
    if (env.apiMode === 'local') {
      platformEngine.markNotificationRead(notificationId);
      return;
    }
    await this.requestJson<AppNotification>(
      `/notifications/${notificationId}/read`,
      { method: 'PATCH' },
      actor
    );
  }

  async markAllNotificationsRead(actor: User): Promise<void> {
    if (env.apiMode === 'local') {
      platformEngine.markAllNotificationsRead(actor.role);
      return;
    }
    await this.requestJson<void>(
      '/notifications/read-all',
      { method: 'POST' },
      actor
    );
  }

  async getS3PresignedUploadUrl(
    fileName: string,
    contentType: string,
    actor?: User | null
  ): Promise<{
    uploadUrl: string | null;
    objectKey: string;
    configured: boolean;
  }> {
    if (env.apiMode === 'local' || !env.s3BucketUrl) {
      return {
        uploadUrl: null,
        objectKey: `local-preview/${Date.now()}-${fileName}`,
        configured: false,
      };
    }
    return this.requestJson(
      '/storage/presigned-upload',
      { method: 'POST', body: JSON.stringify({ fileName, contentType }) },
      actor
    );
  }
}

export const apiService = new ApiService();
