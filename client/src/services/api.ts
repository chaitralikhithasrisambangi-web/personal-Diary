// Optional external backend origin for static hosting or Capacitor Android builds.
// Leave empty when Express serves both the API and frontend on the same origin.
const rawApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = rawApiBase.endsWith('/api')
  ? rawApiBase.slice(0, -4)
  : rawApiBase;

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}/api${normalized}`;
}

export function photoUrl(photoId: string): string {
  return apiUrl(`/photos/${photoId}`);
}

function readCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : '';
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  isFormData?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {};

  if (method !== 'GET') {
    const csrf = readCookie('lytra_csrf');
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.isFormData && options.body instanceof FormData) {
      body = options.body;
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }
  }

  const response = await fetch(apiUrl(path), {
    method,
    headers,
    body,
    credentials: 'include',
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  if (!response.ok) {
    let errorMessage =
      response.status >= 500
        ? 'The diary server is temporarily unavailable. Please wait a moment and try again.'
        : response.status === 404
          ? 'Requested diary endpoint was not found.'
          : `Request failed (${response.status})`;
    let errorCode: string | undefined;
    if (contentType.includes('application/json')) {
      try {
        const data = await response.json();
        if (data && typeof data.error === 'string' && data.error.trim()) {
          errorMessage = data.error;
        }
        errorCode = data.code;
      } catch {
        // invalid JSON on error response — keep friendly message above
      }
    }
    throw new ApiError(response.status, errorMessage, errorCode);
  }

  if (!contentType.includes('application/json')) {
    throw new ApiError(
      502,
      'Cannot reach the diary API server (received HTML instead of JSON). Please check that the backend is running and VITE_API_URL is configured for static/mobile deployments.',
      'NON_JSON_RESPONSE'
    );
  }

  return response.json() as Promise<T>;
}

export function getTodayDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDeviceFullDate(date: Date = new Date()): string {
  return date
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
}

export function formatReadableDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
