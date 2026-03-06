/**
 * Base URL for all API calls.
 * - In development (npm run dev): points to localhost:3002 via Vite proxy
 * - In Docker (Nginx): empty string so Nginx can proxy /v1/* to the api service
 */
export const API_BASE = import.meta.env.VITE_API_BASE ?? "";
