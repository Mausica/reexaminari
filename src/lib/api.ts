import type {
  AuthUser,
  CertificateRequest,
  CertificateTemplate,
  CertificateTypeId,
  InstitutionSettings,
  StudentProfile,
  VerificationResult,
} from '../shared/types.ts';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Eroare de comunicare cu serverul (${res.status}).`
    );
  }
  return data as T;
}

export interface AppConfigResponse {
  demoMode: boolean;
  supabaseConfigured: boolean;
  templates: Record<CertificateTypeId, CertificateTemplate>;
  institutionHeader: {
    ministryLine: string;
    academyLine: string;
    facultyLine: string;
    city: string;
    addressLine: string;
    currentAcademicYear: string;
  };
}

export interface RequestsResponse {
  requests: CertificateRequest[];
  kpis?: {
    newToday: number;
    pending: number;
    approvedThisMonth: number;
    rejected: number;
  };
  nextSuggestedSequence: string;
}

export const api = {
  getConfig: () => apiFetch<AppConfigResponse>('/api/config'),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  registerStudent: (payload: {
    email: string;
    password: string;
    lastName: string;
    fatherInitial: string;
    firstName: string;
  }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: (role: 'student' | 'secretary', email?: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role, email }),
    }),

  getMe: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),

  updateStudentProfile: (profile: Omit<StudentProfile, 'profileCompleted'>) =>
    apiFetch<{ user: AuthUser }>('/api/student/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),

  getRequests: () => apiFetch<RequestsResponse>('/api/requests'),

  createRequest: (payload: {
    typeId: CertificateTypeId;
    purpose: string;
    destinationInstitution: string;
    academicYear: string;
    studyForm: CertificateRequest['studyForm'];
    includeAddress: boolean;
    notes?: string;
  }) =>
    apiFetch<{ request: CertificateRequest }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markInProgress: (id: string) =>
    apiFetch<{ request: CertificateRequest }>(
      `/api/requests/${encodeURIComponent(id)}/mark-in-progress`,
      { method: 'POST' }
    ),

  approveRequest: (
    id: string,
    payload: {
      registrationNumber: string;
      issuedAt: string;
      applyDigitalSignature: boolean;
      applyOfficialStamp: boolean;
    }
  ) =>
    apiFetch<{ request: CertificateRequest; nextSuggestedSequence: string }>(
      `/api/requests/${encodeURIComponent(id)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  rejectRequest: (id: string, rejectionReason: string) =>
    apiFetch<{ request: CertificateRequest }>(
      `/api/requests/${encodeURIComponent(id)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ rejectionReason }),
      }
    ),

  getSettings: () =>
    apiFetch<{
      settings: InstitutionSettings;
      templates: Record<CertificateTypeId, CertificateTemplate>;
    }>('/api/settings'),

  updateInstitutionSettings: (settings: InstitutionSettings) =>
    apiFetch<{ settings: InstitutionSettings }>('/api/settings/institution', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  updateTemplate: (
    typeId: CertificateTypeId,
    payload: Omit<CertificateTemplate, 'typeId'>
  ) =>
    apiFetch<{
      template: CertificateTemplate;
      templates: Record<CertificateTypeId, CertificateTemplate>;
    }>(`/api/settings/templates/${encodeURIComponent(typeId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  verifyCode: (code: string) =>
    apiFetch<VerificationResult>(
      `/api/verify/${encodeURIComponent(code.trim())}`
    ),
};
