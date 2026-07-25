// Same-origin in production (empty base URL). Set VITE_API_BASE_URL only for split deploys.
const configuredBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
export const API_BASE_URL = configuredBase;
