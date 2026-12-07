import type { DayStatus, EditableWindow, EntriesResponse, Entry } from "../types";
import { getLocalTimeZone } from "../utils/dateWindow";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

type GetTokenFn = () => Promise<string | null>;

async function apiRequest<T>(
  path: string,
  getToken: GetTokenFn,
  init?: RequestInit
): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init?.headers);
  headers.set("X-Timezone", getLocalTimeZone());
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }

  return payload as T;
}

export function fetchEntries(
  getToken: GetTokenFn,
  from: string,
  to: string
): Promise<EntriesResponse> {
  const params = new URLSearchParams({ from, to });
  return apiRequest<EntriesResponse>(`/api/entries?${params.toString()}`, getToken);
}

export function saveEntry(
  getToken: GetTokenFn,
  date: string,
  data: { status: DayStatus; note: string }
): Promise<{ entry: Entry; window: EditableWindow }> {
  return apiRequest<{ entry: Entry; window: EditableWindow }>(
    `/api/entries/${date}`,
    getToken,
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  );
}

export function deleteEntry(
  getToken: GetTokenFn,
  date: string
): Promise<{ deleted: boolean; date: string; window: EditableWindow }> {
  return apiRequest<{ deleted: boolean; date: string; window: EditableWindow }>(
    `/api/entries/${date}`,
    getToken,
    {
      method: "DELETE",
    }
  );
}
