const API_BASE = (import.meta.env.VITE_API_URL || '') + '/api/v1';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('vexplore_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });
  } catch (networkErr) {
    throw new Error('Network error: Unable to reach server. Please check connection and try again.');
  }

  if (response.status === 401) {
    localStorage.removeItem('vexplore_token');
    localStorage.removeItem('vexplore_user');
    window.dispatchEvent(new Event('auth-expired'));
  }

  if (!response.ok) {
    let errorDetail = `API request failed (HTTP ${response.status})`;
    try {
      const data = await response.json();
      if (Array.isArray(data.detail)) {
        errorDetail = data.detail
          .map(d => {
            const loc = Array.isArray(d.loc) ? d.loc.slice(1).join('.') : '';
            return loc ? `${loc}: ${d.msg}` : (d.msg || JSON.stringify(d));
          })
          .join('; ');
      } else if (typeof data.detail === 'string' && data.detail) {
        errorDetail = data.detail;
      }
    } catch (e) {}
    throw new Error(errorDetail);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  // Auth & Password Recovery
  login: (username, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
  getMe: () => apiRequest('/auth/me'),
  forgotPassword: (email) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  verifyResetCode: (email, code) =>
    apiRequest('/auth/verify-reset-code', {
      method: 'POST',
      body: JSON.stringify({ email, code })
    }),
  resetPassword: (email, code, new_password) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, new_password })
    }),
  getEmailStatus: () => apiRequest('/auth/email-status'),
  sendTestEmail: (email) =>
    apiRequest('/auth/test-email', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),

  // Classifications
  getCategories: () => apiRequest('/classifications/categories'),
  getTypes: () => apiRequest('/classifications/types'),
  getPlanningModes: () => apiRequest('/classifications/planning-modes'),

  // Trips
  getTrips: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/trips/?${q}`);
  },
  getTrip: (id) => apiRequest(`/trips/${id}`),
  createTrip: (data) =>
    apiRequest('/trips/', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateTripBase: (id, data) =>
    apiRequest(`/trips/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteTrip: (id) =>
    apiRequest(`/trips/${id}`, {
      method: 'DELETE'
    }),

  // Trip Steps
  updateBasicInfo: (id, data) =>
    apiRequest(`/trips/${id}/basic-info`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateParticipants: (id, data) =>
    apiRequest(`/trips/${id}/participants`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  calculateRooms: (id, params) =>
    apiRequest(`/trips/${id}/room-allocation/calculate`, {
      method: 'POST',
      body: JSON.stringify(params)
    }),
  updateTravelSegments: (id, data) =>
    apiRequest(`/trips/${id}/travel-segments`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateAccommodations: (id, data) =>
    apiRequest(`/trips/${id}/accommodations`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateMeals: (id, data) =>
    apiRequest(`/trips/${id}/meals`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateActivities: (id, data) =>
    apiRequest(`/trips/${id}/activities`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateVisas: (id, data) =>
    apiRequest(`/trips/${id}/visas`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateInsurances: (id, data) =>
    apiRequest(`/trips/${id}/insurances`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateOverheads: (id, data) =>
    apiRequest(`/trips/${id}/overheads`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateCostSummary: (id, data) =>
    apiRequest(`/trips/${id}/cost-summary`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  submitApproval: (id, data) =>
    apiRequest(`/trips/${id}/approvals`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  getTripChanges: (id) => apiRequest(`/trips/${id}/changes`),
  getTripAccess: (id) => apiRequest(`/trips/${id}/access`),
  grantTripAccess: (id, email) =>
    apiRequest(`/trips/${id}/access`, {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  revokeTripAccess: (id, userId) =>
    apiRequest(`/trips/${id}/access/${userId}`, {
      method: 'DELETE'
    }),

  // Users & Operators
  getUsers: () => apiRequest('/users/'),
  createUser: (data) =>
    apiRequest('/users/', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateUser: (id, data) =>
    apiRequest(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteUser: (id) =>
    apiRequest(`/users/${id}`, {
      method: 'DELETE'
    }),
  getAuditLogs: (tripId) => apiRequest(tripId ? `/audit/?trip_id=${tripId}` : '/audit/'),

  // Export
  getExcelDownloadUrl: (id) => `/api/v1/export/${id}/excel`,
};
