const KEY = "cdramas_write_password_v1";

export function getCachedPassword(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setCachedPassword(pw: string): void {
  try {
    localStorage.setItem(KEY, pw);
  } catch {
    /* ignore */
  }
}

export function clearCachedPassword(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
