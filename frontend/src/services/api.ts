export const API = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

export function getToken() {
  return localStorage.getItem("twiggy_token") || "";
}
export function saveToken(token: string) {
  localStorage.setItem("twiggy_token", token);
}
export function clearToken() {
  localStorage.removeItem("twiggy_token");
}
export async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const body = await response.text();
  const data = body ? JSON.parse(body) : {};
  if (!response.ok) throw new Error(data.error || data.detail || "Request failed");
  return data as T;
}
export async function streamChat(text: string, onEvent: (event: any) => void) {
  const response = await fetch(`${API}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ text })
  });
  if (!response.ok || !response.body) throw new Error("Could not connect to Genie");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";
    for (const chunk of chunks) {
      const line = chunk.split("\n").find(x => x.startsWith("data: "));
      if (line) {
        try { onEvent(JSON.parse(line.slice(6))); } catch { /* ignore malformed event */ }
      }
    }
  }
}
