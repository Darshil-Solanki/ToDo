import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiRequest, setAccessToken } from './client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe('apiRequest', () => {
  it('turns the Django error shape into an ApiError with field messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          error: {
            code: 'validation_error',
            message: 'The request data is invalid.',
            details: { title: ['This field may not be blank.'] },
          },
        }),
      ),
    );

    const error = await apiRequest('/tasks/', { method: 'POST', body: { title: '' } }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).fieldError('title')).toBe('This field may not be blank.');
  });

  it('refreshes the access token once after a 401, then retries the request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'not_authenticated', message: 'expired' } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { access: 'fresh-token' }))
      .mockResolvedValueOnce(
        jsonResponse(200, { results: [], count: 0, next: null, previous: null }),
      );
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken('stale-token');

    const page = await apiRequest<{ count: number }>('/tasks/');

    expect(page.count).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const retriedHeaders = (fetchMock.mock.calls[2] as [string, RequestInit])[1].headers as Record<
      string,
      string
    >;
    expect(retriedHeaders.Authorization).toBe('Bearer fresh-token');
  });

  it('does not try to refresh when retryOnUnauthorized is false', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(401, { error: { code: 'x', message: 'bad login' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/auth/login/', { method: 'POST', retryOnUnauthorized: false }),
    ).rejects.toThrow('bad login');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
