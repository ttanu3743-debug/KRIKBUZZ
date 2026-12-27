const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const TOKEN_STORAGE_KEY = 'krikbuzz_auth_token';
export const USER_STORAGE_KEY = 'krikbuzz_auth_user';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function persistAuth(token, user) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const start = performance.now();
  const token = getStoredToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const latencyMs = Math.round(performance.now() - start);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const fallbackMessage =
      response.status === 500 && typeof data !== 'object'
        ? 'Backend server is restarting or temporarily unreachable. Please retry in a few seconds.'
        : `Request failed with status ${response.status}`;
    const message =
      (typeof data === 'object' && data !== null && data.error) ||
      fallbackMessage;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { data, status: response.status, latencyMs };
}

export async function checkHealth() {
  return apiRequest('/api/health');
}

export async function signupUser({ name, email, password }) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function loginUser({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function getCurrentUser() {
  return apiRequest('/api/auth/me');
}

export async function requestPasswordReset(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function confirmPasswordReset({ token, password }) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export async function changePassword({ currentPassword, newPassword }) {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function fetchChatMessages(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`);
}

export async function sendChatMessage(matchId, text) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function askMatch(matchId, question) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}

export async function fetchMatches(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const query = qs.toString();
  return apiRequest(`/api/matches${query ? `?${query}` : ''}`);
}

export async function fetchMatchById(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}`);
}

export async function fetchMatchScorecard(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/scorecard`);
}

export async function fetchMatchSquad(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/squad`);
}

export async function fetchPlayerPhotos(names = []) {
  return apiRequest('/api/matches/player-photos', {
    method: 'POST',
    body: JSON.stringify({ names }),
  });
}

export async function fetchMatchCommentary(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/commentary`);
}

export async function fetchMatchBalls(matchId, since = 0) {
  return apiRequest(
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(since)}`
  );
}

export async function submitPrediction({
  matchId,
  predictionType,
  predictedValue,
  targetSeq,
}) {
  return apiRequest('/api/predictions', {
    method: 'POST',
    body: JSON.stringify({ matchId, predictionType, predictedValue, targetSeq }),
  });
}

export async function fetchMyPredictions(matchId) {
  const qs = matchId ? `?matchId=${encodeURIComponent(matchId)}` : '';
  return apiRequest(`/api/predictions/my${qs}`);
}

export async function fetchPredictionSummary(matchId) {
  return apiRequest(
    `/api/predictions/summary?matchId=${encodeURIComponent(matchId)}`
  );
}

export async function fetchLeaderboard(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`);
}
