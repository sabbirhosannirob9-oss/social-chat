export function cleanText(value: unknown, max = 4000): string { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
export function isValidUsername(value: string): boolean { return /^[a-z0-9_]{3,24}$/.test(value.trim().toLowerCase()); }
export function isValidEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()); }
export function isValidHttpUrl(value: string): boolean { try { const u = new URL(value); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } }
export function validateMessage(value: string): string | null { const text = cleanText(value); if (!text) return 'Message cannot be empty.'; if (text.length > 4000) return 'Message is too long.'; return null; }

