const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

export const TOKEN_KEYS = {
  access: 'hrms.accessToken',
  refresh: 'hrms.refreshToken',
} as const;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Array<{ field: string; message: string }>,
    public readonly previewLink?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code: string; message: string; details?: Array<{ field: string; message: string }> };
}

export interface ApiResponse<T> {
  data: T;
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = localStorage.getItem(TOKEN_KEYS.refresh);
  if (!refreshToken) return false;
  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) return false;
    const envelope = (await response.json()) as ApiEnvelope<{ accessToken: string; refreshToken: string }>;
    if (!envelope.data) return false;
    localStorage.setItem(TOKEN_KEYS.access, envelope.data.accessToken);
    localStorage.setItem(TOKEN_KEYS.refresh, envelope.data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

function clearTokens(): void {
  localStorage.removeItem(TOKEN_KEYS.access);
  localStorage.removeItem(TOKEN_KEYS.refresh);
}

async function parse<T>(response: Response): Promise<ApiResponse<T>> {
  let envelope: ApiEnvelope<T>;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'The server returned an invalid response');
  }
  if (!response.ok || envelope.error) {
    const error = envelope.error ?? { code: 'UNKNOWN', message: 'Request failed' };
    throw new ApiError(response.status, error.code, error.message, error.details);
  }
  return { data: envelope.data as T };
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; skipAuth?: boolean } = {},
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, skipAuth = false } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!skipAuth) {
    const token = localStorage.getItem(TOKEN_KEYS.access);
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 401 && !skipAuth) {
    refreshInFlight ??= refreshTokens().finally(() => {
      refreshInFlight = null;
    });
    const refreshed = await refreshInFlight;
    if (refreshed) {
      const token = localStorage.getItem(TOKEN_KEYS.access);
      if (token) headers.Authorization = `Bearer ${token}`;
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } else {
      clearTokens();
    }
  }

  return parse<T>(response);
}

export function storeSession(accessToken: string, refreshToken: string): void {
  localStorage.setItem(TOKEN_KEYS.access, accessToken);
  localStorage.setItem(TOKEN_KEYS.refresh, refreshToken);
}

export function clearSession(): void {
  clearTokens();
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}
