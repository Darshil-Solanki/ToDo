import { apiRequest, refreshAccessToken, setAccessToken } from './client';

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface RegisterInput extends Credentials {
  email: string;
}

export interface ResetConfirmInput {
  uid: string;
  token: string;
  new_password: string;
}

export function fetchCurrentUser(): Promise<User> {
  return apiRequest<User>('/auth/me/');
}

export async function login(credentials: Credentials): Promise<User> {
  const tokens = await apiRequest<{ access: string }>('/auth/login/', {
    method: 'POST',
    body: credentials,
    retryOnUnauthorized: false,
  });
  setAccessToken(tokens.access);
  return fetchCurrentUser();
}

export async function register(input: RegisterInput): Promise<User> {
  await apiRequest<User>('/auth/register/', {
    method: 'POST',
    body: input,
    retryOnUnauthorized: false,
  });
  return login(input);
}

export async function logout(): Promise<void> {
  try {
    await apiRequest<undefined>('/auth/logout/', { method: 'POST', retryOnUnauthorized: false });
  } finally {
    setAccessToken(null);
  }
}

/** Restores the session on page load, if the browser still holds a valid refresh cookie. */
export async function restoreSession(): Promise<User | null> {
  if (!(await refreshAccessToken())) return null;
  return fetchCurrentUser();
}

export function requestPasswordReset(email: string): Promise<{ detail: string }> {
  return apiRequest('/auth/password-reset/', {
    method: 'POST',
    body: { email },
    retryOnUnauthorized: false,
  });
}

export function confirmPasswordReset(input: ResetConfirmInput): Promise<{ detail: string }> {
  return apiRequest('/auth/password-reset/confirm/', {
    method: 'POST',
    body: input,
    retryOnUnauthorized: false,
  });
}
