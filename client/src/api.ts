// One small wrapper around fetch(), used by every page.
// It adds the login token, sends/reads JSON and turns server errors into thrown Errors.

// The login token is saved in localStorage, so it survives refreshing or closing the browser.
// It stops working on logout or after 2 hours (the server decides that).
export const TOKEN_KEY = "skillswap.token";
const readToken = () => localStorage.getItem(TOKEN_KEY) ?? "";
let handleRejected = () => {};

export const authToken = {
  set(newToken: string) {
    localStorage.setItem(TOKEN_KEY, newToken);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
  },
  exists: () => readToken() !== "",
  /** Run this when the server stops accepting our token (it expired or was logged out). */
  onRejected(handler: () => void) {
    handleRejected = handler;
  },
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const sentToken = readToken();
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Is it running?", 0);
  }

  // 401 for the token we are still using means it is no longer good, so log out.
  // (On /login a 401 only means the typed password was wrong.)
  if (response.status === 401 && sentToken && sentToken === readToken() && path !== "/login") {
    authToken.clear();
    handleRejected();
  }

  // 204 = success with no body (used by DELETE)
  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || "Something went wrong.", response.status);
  return data as T;
}

/** Turn any caught value into a message we can show the user. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
