import { ApiError } from './client';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

/** A message fit to show a user, whatever kind of error was thrown. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return 'Cannot reach the server. Check your connection.';
  return FALLBACK_MESSAGE;
}
