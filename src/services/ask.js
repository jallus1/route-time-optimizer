// The one place that sends a question to another website.
import { problemWith } from '../core/problems.js';

// Services that did not accept their key the last time they were asked.
export const refusedKeys = new Set();

// Gives the answer, also when the service says no: check `ok` and `status`. No answer at all throws a Problem.
export async function ask(service, url, { signal, timeout, ...options }) {
  const limit = AbortSignal.timeout(timeout);
  let response, data;
  try {
    response = await fetch(url, { ...options, signal: signal ? AbortSignal.any([signal, limit]) : limit });
    data = response.ok ? await response.json() : await response.json().catch(() => null);
  } catch (error) {
    throw signal?.aborted ? error : problemWith(service);
  }
  const { ok, status } = response;
  if (ok) refusedKeys.delete(service);
  else if (problemWith(service, status).key) refusedKeys.add(service);
  return { ok, status, data };
}
