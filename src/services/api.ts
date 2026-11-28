import { DeceasedRecord, CemeteryPlot, OCRAnalysisResult } from '../types';

const STORAGE_KEY_SERVER_URL = 'tombfinder_server_url';
const STORAGE_KEY_AUTH_TOKEN = 'tombfinder_auth_token';
export const DEFAULT_HOST_SERVER_URL =
  ((import.meta as any).env?.VITE_API_BASE_URL || '').trim() || 'http://192.168.1.10:3000';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_AUTH_TOKEN);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(STORAGE_KEY_AUTH_TOKEN, token);
    else localStorage.removeItem(STORAGE_KEY_AUTH_TOKEN);
  } catch {}
}

function authJsonHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getAuthToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export function getServerUrl(): string {
  // If running on Vite dev server (port 5173), return empty string so calls go through Vite's proxy directly
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return '';
  }

  const saved = localStorage.getItem(STORAGE_KEY_SERVER_URL);
  if (saved && saved.trim()) {
    const cleanSaved = saved.trim().replace(/\/+$/, '');
    // If on a mobile device or Capacitor, auto-heal any stale localhost/127.0.0.1 configuration
    const isMobile = typeof window !== 'undefined' && (
      Boolean((window as any).Capacitor) ||
      window.location.protocol === 'capacitor:' ||
      /android|iphone|ipad|ipod/i.test(navigator.userAgent)
    );
    if (isMobile && (cleanSaved.includes('localhost') || cleanSaved.includes('127.0.0.1'))) {
      localStorage.setItem(STORAGE_KEY_SERVER_URL, DEFAULT_HOST_SERVER_URL);
      return DEFAULT_HOST_SERVER_URL;
    }
    return cleanSaved;
  }

  // If running on desktop PC browser testing locally
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3000';
  }

  // Always default to PC host server on port 3000
  return DEFAULT_HOST_SERVER_URL;
}

export function setServerUrl(url: string): void {
  let clean = url.trim().replace(/\/+$/, '');
  if (clean && !clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `http://${clean}`;
  }
  localStorage.setItem(STORAGE_KEY_SERVER_URL, clean);
}

function buildApiUrl(endpoint: string): string {
  const base = getServerUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return base ? `${base}${cleanEndpoint}` : cleanEndpoint;
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const base = getServerUrl();
  const clean = url.startsWith('/') ? url : `/${url}`;
  return base ? `${base}${clean}` : clean;
}

export async function checkServerHealth(overrideUrl?: string): Promise<{ ok: boolean; statusDetail: string; latencyMs: number }> {
  const start = performance.now();
  
  // List of candidates to probe in order of priority:
  const candidates: string[] = [];
  if (overrideUrl !== undefined && overrideUrl.trim()) {
    let clean = overrideUrl.trim().replace(/\/+$/, '');
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) clean = `http://${clean}`;
    candidates.push(clean);
  } else {
    const current = getServerUrl();
    if (current && !current.includes('localhost') && !current.includes('127.0.0.1')) {
      candidates.push(current);
    }
    if (!candidates.includes(DEFAULT_HOST_SERVER_URL)) {
      candidates.push(DEFAULT_HOST_SERVER_URL);
    }
    // Also add fallback if on emulator
    if (!candidates.includes('http://10.0.2.2:3000')) {
      candidates.push('http://10.0.2.2:3000');
    }
    // If on PC/browser
    if (!candidates.includes('http://localhost:3000')) {
      candidates.push('http://localhost:3000');
    }
  }

  let lastError = 'Server unreachable';
  for (const candidate of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const url = `${candidate}/api/system/status`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        if (overrideUrl === undefined && candidate !== getServerUrl()) {
          setServerUrl(candidate);
        }
        return {
          ok: true,
          statusDetail: data.ocr_engine || 'Connected to TombFinder Server',
          latencyMs: Math.round(performance.now() - start)
        };
      }
    } catch (err: any) {
      lastError = err.name === 'AbortError' ? 'Connection timed out' : (err.message || 'Server unreachable');
    }
  }

  return {
    ok: false,
    statusDetail: lastError,
    latencyMs: Math.round(performance.now() - start)
  };
}

export async function searchRecords(query = ''): Promise<DeceasedRecord[]> {
  const params = new URLSearchParams();
  if (query) params.append('search', query);
  const qStr = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(buildApiUrl(`/api/records${qStr}`));
  if (!res.ok) throw new Error(`Failed to fetch records: ${res.statusText}`);
  return res.json();
}

export async function getRecord(id: number): Promise<DeceasedRecord> {
  const res = await fetch(buildApiUrl(`/api/records/${id}`));
  if (!res.ok) throw new Error(`Record #${id} not found`);
  return res.json();
}

export async function getCemeteryPlots(): Promise<CemeteryPlot[]> {
  try {
    const res = await fetch(buildApiUrl('/api/plots'));
    if (res.ok) return await res.json();
  } catch {
    // fallback to alternative endpoint
  }
  const res = await fetch(buildApiUrl('/api/cemetery-plots'));
  if (!res.ok) throw new Error('Failed to fetch plots');
  return res.json();
}

export async function uploadOcrImage(
  imageDataUrl: string,
  filename = 'field_scan.jpg',
  geo?: { latitude?: number; longitude?: number; captured_by?: string; cemetery_name?: string }
): Promise<OCRAnalysisResult> {
  const res = await fetch(buildApiUrl('/api/ocr/upload'), {
    method: 'POST',
    headers: authJsonHeaders(),
    body: JSON.stringify({
      filename,
      image_data_url: imageDataUrl,
      latitude: geo?.latitude || 9.124501,
      longitude: geo?.longitude || 125.534120,
      captured_by: geo?.captured_by || 'Field Mobile Surveyor',
      cemetery_name: geo?.cemetery_name || 'Cabadbaran Public Cemetery',
      source: 'Mobile App'
    })
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `OCR Upload failed (${res.status})`);
  }
  const task = await res.json();
  return {
    id: task.id,
    raw_extracted_text: task.raw_extracted_text,
    confidence_score: task.confidence_score,
    angle_classification: task.angle_classification,
    ocr_engine: task.ocr_engine,
    suggested_name: task.suggested_name,
    suggested_birth_date: task.suggested_birth_date,
    suggested_death_date: task.suggested_death_date,
    suggested_epitaph: task.suggested_epitaph,
    bounding_boxes: task.bounding_boxes || [],
    cemetery_name: task.cemetery_name,
    latitude: task.latitude,
    longitude: task.longitude,
    captured_by: task.captured_by,
    image_data_url: task.image_url || imageDataUrl
  };
}

export async function verifyAndPublishRecord(payload: {
  ocr_task_id?: number;
  full_name: string;
  birth_date: string;
  death_date: string;
  epitaph?: string;
  cemetery_name?: string;
  latitude?: number;
  longitude?: number;
  tombstone_image_url?: string;
  verified_by?: string;
}): Promise<DeceasedRecord> {
  const res = await fetch(buildApiUrl('/api/ocr/verify'), {
    method: 'POST',
    headers: authJsonHeaders(),
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to verify and publish record');
  }
  const data = await res.json();
  return data.record;
}

export async function updateOcrTaskDraft(taskId: number, payload: {
  suggested_name?: string;
  suggested_birth_date?: string;
  suggested_death_date?: string;
  suggested_epitaph?: string;
  cemetery_name?: string;
  latitude?: number;
  longitude?: number;
  status?: string;
}): Promise<any> {
  const res = await fetch(buildApiUrl(`/api/ocr/tasks/${taskId}`), {
    method: 'PUT',
    headers: authJsonHeaders(),
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update task draft');
  }
  return res.json();
}

export async function authenticateStaff(
  identifier: string,
  password: string
): Promise<{ success: boolean; user?: any; error?: string }> {
  const cleanId = identifier.trim().toLowerCase();

  // 1. Try Server Auth
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(buildApiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanId, username: cleanId, password }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      if (data.token) setAuthToken(data.token);
      if (data.token) setAuthToken(data.token);
      return { success: true, user: data.user };
    }
    if (data.error) {
      return { success: false, error: data.error };
    }
  } catch {
    // Fallback to offline cache if server is unreachable
  }

  // 2. Check local offline registered accounts (offline-first for newly created accounts)
  try {
    const localUsersStr = localStorage.getItem('tombfinder_local_users');
    if (localUsersStr) {
      const localUsers: any[] = JSON.parse(localUsersStr);
      const matched = localUsers.find(
        u => (
          u.username?.toLowerCase() === cleanId ||
          u.email?.toLowerCase() === cleanId ||
          u.name?.toLowerCase() === cleanId
        ) && u.password === password
      );
      if (matched) {
        return { success: true, user: matched };
      }
    }
  } catch {}

  return { success: false, error: 'Account not found or password incorrect.' };
}

export async function registerUser(params: {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
}): Promise<{ success: boolean; user?: any; error?: string }> {
  const { firstName, lastName, username, password } = params;

  // Validation
  if (!firstName.trim() || !lastName.trim() || !username.trim() || !password) {
    return { success: false, error: 'All fields are required.' };
  }

  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!hasLetter || !hasNumber || !hasSpecial) {
    return {
      success: false,
      error: 'Password must contain letters, numbers, and special characters.'
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(buildApiUrl('/api/auth/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        username: username.trim(),
        password
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      if (data.token) setAuthToken(data.token);
      // Also cache locally for offline login
      try {
        const localUsers = JSON.parse(localStorage.getItem('tombfinder_local_users') || '[]');
        localUsers.push({
          ...data.user,
          password
        });
        localStorage.setItem('tombfinder_local_users', JSON.stringify(localUsers));
      } catch {}
      return { success: true, user: data.user };
    }
    if (data.error) {
      return { success: false, error: data.error };
    }
  } catch {
    // If backend is unreachable, register locally
  }

  // Offline registration fallback
  try {
    const localUsers: any[] = JSON.parse(localStorage.getItem('tombfinder_local_users') || '[]');
    const cleanUname = username.trim();
    if (localUsers.some(u => u.username?.toLowerCase() === cleanUname.toLowerCase())) {
      return { success: false, error: 'Username already exists.' };
    }
    const newUser = {
      id: Date.now(),
      name: `${firstName.trim()} ${lastName.trim()}`,
      username: cleanUname,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: cleanUname,
      role: 'Staff',
      password,
      avatar_url: '',
      status: 'Active',
      can_access_mobile: true
    };
    localUsers.push(newUser);
    localStorage.setItem('tombfinder_local_users', JSON.stringify(localUsers));
    return { success: true, user: newUser };
  } catch (err: any) {
    return { success: false, error: err.message || 'Registration failed.' };
  }
}

/**
 * Syncs the logged-in user's Websystem profile (avatar_url, name, role, status)
 * so profile picture changes made on the web dashboard reflect on mobile.
 */
export async function syncCurrentUserProfile(currentUser: any): Promise<any | null> {
  if (!currentUser) return null;
  try {
    const res = await fetch(buildApiUrl('/api/users'));
    if (!res.ok) return null;
    const data = await res.json();
    const users: any[] = Array.isArray(data?.users) ? data.users : [];
    const match = users.find(
      u =>
        (currentUser.id != null && u.id === currentUser.id) ||
        (currentUser.email && u.email?.toLowerCase() === String(currentUser.email).toLowerCase()) ||
        (currentUser.username && u.email?.toLowerCase() === String(currentUser.username).toLowerCase()) ||
        (currentUser.name && u.name?.toLowerCase() === String(currentUser.name).toLowerCase())
    );
    if (!match) return null;
    return {
      ...currentUser,
      id: match.id ?? currentUser.id,
      name: match.name || currentUser.name,
      email: match.email || currentUser.email,
      role: match.role || currentUser.role,
      status: match.status || currentUser.status,
      avatar_url: match.avatar_url ?? currentUser.avatar_url ?? ''
    };
  } catch {
    return null;
  }
}
