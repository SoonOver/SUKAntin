export const checkSession = async (fetcher = api) => !(await fetcher('/api/session')).error;

export const api = async (path, { method = 'GET', body, headers } = {}) => {
  try {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(headers || {}) },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return { error: payload?.error || `HTTP_${response.status}` };
    return { data: payload?.data };
  } catch {
    return { error: 'TIDAK_TERHUBUNG' };
  }
};
