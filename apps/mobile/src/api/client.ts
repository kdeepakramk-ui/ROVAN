import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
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
  GeoCheckInRecord,
  HelpDeskTicket,
  LeaveRequest,
  RegisterRequest,
  StudentProfile,
  TicketComment,
  User,
} from '@jit-campus/shared';

const TOKEN_STORAGE_KEY = 'jit_campus_suite_jwt';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function getStoredJwt(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function saveStoredJwt(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore on platforms where SecureStore is unavailable
  }
}

export async function clearStoredJwt(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore on platforms where SecureStore is unavailable
  }
}

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getStoredJwt();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function unwrap<T>(responseData: ApiResponse<T>): T {
  if (!responseData.success || responseData.data === undefined) {
    throw new Error(responseData.error?.message ?? 'API returned an unsuccessful response');
  }
  return responseData.data;
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const payload = err.response?.data as ApiResponse<unknown> | undefined;
    return payload?.error?.message ?? err.message;
  }
  return err instanceof Error ? err.message : 'Unexpected error';
}

export const mobileApi = {
  async register(input: RegisterRequest): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/register', input);
    return unwrap(data);
  },

  async login(rollNumber: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', {
      rollNumber,
      password,
    });
    return unwrap(data);
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<ApiResponse<User>>('/auth/me');
    return unwrap(data);
  },

  async getCirculars(department?: CircularAudience): Promise<Circular[]> {
    const { data } = await apiClient.get<ApiResponse<Circular[]>>('/circulars', {
      params: department && department !== 'ALL' ? { department } : undefined,
    });
    return unwrap(data);
  },

  async getLeaves(): Promise<LeaveRequest[]> {
    const { data } = await apiClient.get<ApiResponse<LeaveRequest[]>>('/leaves');
    return unwrap(data);
  },

  async applyLeave(input: CreateLeaveRequestInput): Promise<LeaveRequest> {
    const { data } = await apiClient.post<ApiResponse<LeaveRequest>>('/leaves', input);
    return unwrap(data);
  },

  async checkIn(latitude: number, longitude: number, note?: string): Promise<GeoCheckInRecord> {
    const { data } = await apiClient.post<ApiResponse<GeoCheckInRecord>>('/checkins', {
      latitude,
      longitude,
      note,
    });
    return unwrap(data);
  },

  async getCheckIns(): Promise<GeoCheckInRecord[]> {
    const { data } = await apiClient.get<ApiResponse<GeoCheckInRecord[]>>('/checkins');
    return unwrap(data);
  },

  async getTickets(): Promise<HelpDeskTicket[]> {
    const { data } = await apiClient.get<ApiResponse<HelpDeskTicket[]>>('/helpdesk');
    return unwrap(data);
  },

  async createTicket(input: CreateTicketInput): Promise<HelpDeskTicket> {
    const { data } = await apiClient.post<ApiResponse<HelpDeskTicket>>('/helpdesk', input);
    return unwrap(data);
  },

  async addTicketComment(ticketId: string, message: string): Promise<TicketComment> {
    const { data } = await apiClient.post<ApiResponse<TicketComment>>(
      `/helpdesk/${ticketId}/comments`,
      { message }
    );
    return unwrap(data);
  },

  async getAttendance(): Promise<AttendanceRecord> {
    const { data } = await apiClient.get<ApiResponse<AttendanceRecord>>('/bridge/attendance');
    return unwrap(data);
  },

  async getCIAPerformance(): Promise<ExamPerformance> {
    const { data } = await apiClient.get<ApiResponse<ExamPerformance>>('/bridge/cia');
    return unwrap(data);
  },

  async getSEAPerformance(): Promise<ExamPerformance> {
    const { data } = await apiClient.get<ApiResponse<ExamPerformance>>('/bridge/sea');
    return unwrap(data);
  },

  async getExamApplications(): Promise<ExamApplication[]> {
    const { data } = await apiClient.get<ApiResponse<ExamApplication[]>>(
      '/bridge/exam-applications'
    );
    return unwrap(data);
  },

  async getStudentProfile(): Promise<StudentProfile> {
    const { data } = await apiClient.get<ApiResponse<StudentProfile>>('/bridge/profile');
    return unwrap(data);
  },
};
