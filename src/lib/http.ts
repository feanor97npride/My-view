// fetch with a time limit, for the services the portal depends on. Without it, a service that stops
// answering leaves the page waiting until the server gives up.
const READ_MS = 10_000;
const WRITE_MS = 15_000;

export async function fetchWithTimeout(service: string, url: string, init: RequestInit = {}, ms?: number): Promise<Response> {
  const isRead = !init.method || init.method === "GET";
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms ?? (isRead ? READ_MS : WRITE_MS)) });
    // The body is read here so that the limit, and the message below, also cover an answer that stops halfway.
    const body = await res.arrayBuffer();
    return new Response(body.byteLength ? body : null, { status: res.status, statusText: res.statusText, headers: res.headers });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      // A write may have gone through even though the answer never came.
      throw new Error(
        isRead
          ? `${service} demorou demais para responder. Tente de novo em instantes.`
          : `${service} demorou demais para responder. Confira lá se a ação foi feita antes de repetir.`,
      );
    }
    throw err;
  }
}
