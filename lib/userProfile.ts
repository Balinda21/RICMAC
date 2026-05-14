'use client';

const KEY_PREFIX = 'ricmac:profile:';

export interface LocalProfile {
  avatarDataUrl?: string;
  displayName?: string;
}

export function getProfile(userId: string | undefined): LocalProfile {
  if (!userId || typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(KEY_PREFIX + userId);
    return raw ? (JSON.parse(raw) as LocalProfile) : {};
  } catch {
    return {};
  }
}

export function setProfile(userId: string, patch: Partial<LocalProfile>): LocalProfile {
  const cur = getProfile(userId);
  const next = { ...cur, ...patch };
  localStorage.setItem(KEY_PREFIX + userId, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('profile:updated', { detail: { userId } }));
  return next;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
