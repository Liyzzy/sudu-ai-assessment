// Uses Vite's /api proxy locally, or VITE_API_BASE_URL when deployed online
let apiBaseUrl = '';
if (import.meta.env.VITE_API_BASE_URL) {
  apiBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '');
}

const TOKEN_STORAGE_KEY = 'sudu_auth_token';

// Builds standard HTTP headers and attaches the saved JWT token if present
function buildHeaders(includeJsonContentType) {
  const headers = {};

  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }

  const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (savedToken) {
    headers['Authorization'] = `Bearer ${savedToken}`;
  }

  return headers;
}

// Reads the JSON response and throws a clear error message if the request failed
async function parseApiResponse(response) {
  let payload = null;

  try {
    payload = await response.json();
  } catch (parseError) {
    payload = null;
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;

    if (payload && Array.isArray(payload.details) && payload.details.length > 0) {
      message = payload.details.join(' ');
    } else if (payload && payload.error) {
      message = payload.error;
    }

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return payload;
}

// POST /api/auth/login to sign in and get a JWT token
export async function loginUser(email, password) {
  const response = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email,
      password: password,
    }),
  });

  return parseApiResponse(response);
}

// GET /api/orders with optional status, search, sort, page, and limit filters
export async function fetchOrders(filters) {
  const params = new URLSearchParams();

  if (filters.status && filters.status !== 'All') {
    params.set('status', filters.status);
  }

  if (filters.search && filters.search.trim().length > 0) {
    params.set('search', filters.search.trim());
  }

  if (filters.sort) {
    params.set('sort', filters.sort);
  }

  if (filters.page) {
    params.set('page', String(filters.page));
  }

  if (filters.limit) {
    params.set('limit', String(filters.limit));
  }

  const queryString = params.toString();
  let url = `${apiBaseUrl}/api/orders`;

  if (queryString.length > 0) {
    url = `${url}?${queryString}`;
  }

  const response = await fetch(url, {
    headers: buildHeaders(false),
  });

  return parseApiResponse(response);
}

// POST /api/orders to create a new production order
export async function createOrder(orderPayload) {
  const response = await fetch(`${apiBaseUrl}/api/orders`, {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify(orderPayload),
  });

  return parseApiResponse(response);
}

// PATCH /api/orders/:id to update an order's status
export async function updateOrderStatus(orderId, nextStatus, note) {
  const bodyData = {
    status: nextStatus,
  };

  if (note && note.trim().length > 0) {
    bodyData.note = note.trim();
  }

  const response = await fetch(`${apiBaseUrl}/api/orders/${orderId}`, {
    method: 'PATCH',
    headers: buildHeaders(true),
    body: JSON.stringify(bodyData),
  });

  return parseApiResponse(response);
}

// GET /api/orders/:id/history to load the audit trail for a single order
export async function fetchOrderHistory(orderId) {
  const response = await fetch(`${apiBaseUrl}/api/orders/${orderId}/history`, {
    headers: buildHeaders(false),
  });

  return parseApiResponse(response);
}