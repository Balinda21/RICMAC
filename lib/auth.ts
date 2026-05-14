import { User } from './types';

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function storeAuth(accessToken: string, refreshToken: string, user: User) {
  localStorage.setItem('accessToken', accessToken);
  localStorage.setItem('refreshToken', refreshToken);
  localStorage.setItem('user', JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
}

export function isAdmin(user: User | null) {
  return user?.role === 'ADMIN';
}

export function isPartner(user: User | null) {
  return user?.role === 'PARTNER';
}

export function isDriver(user: User | null) {
  return user?.role === 'DRIVER';
}
