import {
  ApiResponse,
  AttendanceRecord,
  AuthResponse,
  Circular,
  CircularAudience,
  CreateLeaveRequestInput,
  CreateTicketInput,
  GeoCheckInRecord,
  HelpDeskTicket,
  LeaveRequest,
  PortalSyncPayload,
  RegisterRequest,
  ReviewLeaveRequestInput,
  TicketComment,
} from '@jit-campus/shared';

const DEFAULT_API_BASE = 'http://localhost:4000/api/v1';

export class WidgetApiClient {
  private token: string | null = null;
  private readonly baseUrl: string;

  constructor(baseUrl: string = DEFAULT_API_BASE) {
    this.baseUrl = baseUrl;
    try {
      this.token = window.localStorage.getItem('jit_campus_widget_jwt');
    } catch {
      this.token = null;
    }
  }

  setToken(token: string | null): void {
    this.token = token;
    try {
      if (token) {
        window.localStorage.setItem('jit_campus_widget_jwt', token);
      } else {
        window.localStorage.removeItem('jit_campus_widget_jwt');
      }
    } catch {
      // Ignore storage failures in sandboxed contexts
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const json = (await res.json()) as ApiResponse<T>;
    if (!res.ok || !json.success || json.data === undefined) {
      throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    }
    return json.data;
  }

  register(input: RegisterRequest): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  login(rollNumber: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ rollNumber, password }),
    });
  }

  getMe() {
    return this.request<AuthResponse['user']>('/auth/me');
  }

  getCirculars(department?: CircularAudience): Promise<Circular[]> {
    const query =
      department && department !== 'ALL' ? `?department=${encodeURIComponent(department)}` : '';
    return this.request<Circular[]>(`/circulars${query}`);
  }

  getLeaves(): Promise<LeaveRequest[]> {
    return this.request<LeaveRequest[]>('/leaves');
  }

  applyLeave(input: CreateLeaveRequestInput): Promise<LeaveRequest> {
    return this.request<LeaveRequest>('/leaves', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  reviewLeave(leaveId: string, input: ReviewLeaveRequestInput): Promise<LeaveRequest> {
    return this.request<LeaveRequest>(`/leaves/${leaveId}/review`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  getTickets(): Promise<HelpDeskTicket[]> {
    return this.request<HelpDeskTicket[]>('/helpdesk');
  }

  createTicket(input: CreateTicketInput): Promise<HelpDeskTicket> {
    return this.request<HelpDeskTicket>('/helpdesk', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  addTicketComment(ticketId: string, message: string): Promise<TicketComment> {
    return this.request<TicketComment>(`/helpdesk/${ticketId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }

  getAttendance(): Promise<AttendanceRecord> {
    return this.request<AttendanceRecord>('/bridge/attendance');
  }

  syncPortalData(
    payload: PortalSyncPayload
  ): Promise<{ syncedModules: string[]; syncedAt: string }> {
    return this.request<{ syncedModules: string[]; syncedAt: string }>('/bridge/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  checkInCampus(latitude: number, longitude: number, note?: string): Promise<GeoCheckInRecord> {
    return this.request<GeoCheckInRecord>('/checkins', {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude, note }),
    });
  }
}
