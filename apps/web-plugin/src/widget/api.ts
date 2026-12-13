import {
  ApiResponse,
  AttendanceRecord,
  AuthResponse,
  Circular,
  CircularAudience,
  CreateLeaveRequestInput,
  CreateTicketInput,
  ExamApplication,
  ExamPerformance,
  HelpDeskTicket,
  LeaveRequest,
  ReviewLeaveRequestInput,
  StudentProfile,
  TicketComment,
  User,
} from '@jit-campus/shared';

export interface LoginWithProfileResponse extends AuthResponse {
  profile?: StudentProfile;
}

export interface PortalAllValuesResponse {
  user: User;
  profile: StudentProfile;
  attendance: AttendanceRecord;
  cia: ExamPerformance;
  sea: ExamPerformance;
  examApplications: ExamApplication[];
  circulars: Circular[];
}

export interface PortalSyncSettings {
  autoSyncEnabled: boolean;
  syncHour: number;
  syncMinute: number;
  lastAutoSyncAt: string | null;
  lastManualSyncAt: string | null;
  lastSyncStatus: 'OK' | 'SESSION_EXPIRED' | 'ERROR' | null;
  lastSyncMessage: string | null;
  hasActiveSession: boolean;
  nextScheduledSyncAt: string | null;
}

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

  login(rollNumber: string, password: string): Promise<LoginWithProfileResponse> {
    return this.request<LoginWithProfileResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ rollNumber, password }),
    });
  }

  getProfile(): Promise<StudentProfile> {
    return this.request<StudentProfile>('/bridge/profile');
  }

  getCIAPerformance(): Promise<ExamPerformance> {
    return this.request<ExamPerformance>('/bridge/cia');
  }

  getSEAPerformance(): Promise<ExamPerformance> {
    return this.request<ExamPerformance>('/bridge/sea');
  }

  getExamApplications(): Promise<ExamApplication[]> {
    return this.request<ExamApplication[]>('/bridge/exam-applications');
  }

  getAllValues(): Promise<PortalAllValuesResponse> {
    return this.request<PortalAllValuesResponse>('/bridge/all-values');
  }

  getSyncSettings(): Promise<PortalSyncSettings> {
    return this.request<PortalSyncSettings>('/bridge/sync-settings');
  }

  updateSyncSettings(patch: {
    autoSyncEnabled?: boolean;
    syncHour?: number;
    syncMinute?: number;
  }): Promise<PortalSyncSettings> {
    return this.request<PortalSyncSettings>('/bridge/sync-settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  refreshPortalNow(
    password?: string
  ): Promise<{ syncedModules: string[]; syncedAt: string; settings: PortalSyncSettings }> {
    return this.request<{
      syncedModules: string[];
      syncedAt: string;
      settings: PortalSyncSettings;
    }>('/bridge/refresh', {
      method: 'POST',
      body: JSON.stringify(password ? { password } : {}),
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
}
