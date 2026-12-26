const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous symbols
const CODE_PREFIX = 'FRAS';
const SESSION_KEY = 'frascos_session_v1';

export interface AccountSession {
  username: string;
  code: string;
  codeHash: string;
}

/**
 * Generates a high-entropy 16-character recovery code (80 bits of entropy)
 * formatted as FRAS-XXXX-XXXX-XXXX-XXXX for easy reading and copying.
 */
export function generateRecoveryCode(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    chars.push(CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]);
  }
  const body = chars.join('');
  return `${CODE_PREFIX}-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

/**
 * Normalizes user-entered recovery code (ignores spaces, dashes, and case).
 * Accepts either 16 body chars or "FRAS" + 16 body chars.
 * Returns canonical "FRAS-XXXX-XXXX-XXXX-XXXX" or null if invalid.
 */
export function normalizeRecoveryCode(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let body = cleaned;
  if (cleaned.startsWith(CODE_PREFIX) && cleaned.length === 20) {
    body = cleaned.slice(CODE_PREFIX.length);
  }
  if (body.length !== 16) return null;
  for (const ch of body) {
    if (!CODE_ALPHABET.includes(ch)) return null;
  }
  return `${CODE_PREFIX}-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

/**
 * Computes the SHA-256 lowercase hex hash (64 chars) of the normalized recovery code.
 * Only this hash is used as the Firestore account document ID.
 */
export async function hashRecoveryCode(normalizedCode: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(normalizedCode);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function maskRecoveryCode(code: string): string {
  const parts = code.split('-');
  if (parts.length !== 5) return '••••-••••-••••';
  return `${parts[0]}-••••-••••-••••-${parts[4]}`;
}

export function loadSavedSession(): AccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountSession>;
    if (
      typeof parsed.username === 'string' &&
      parsed.username.trim().length >= 2 &&
      typeof parsed.code === 'string' &&
      typeof parsed.codeHash === 'string' &&
      /^[a-f0-9]{64}$/.test(parsed.codeHash)
    ) {
      return {
        username: parsed.username.trim(),
        code: parsed.code,
        codeHash: parsed.codeHash,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: AccountSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}
