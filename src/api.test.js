import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getAuthToken, getStoredUser } from '../api';

const USER_STORAGE_KEY = 'bridgeway-user';

describe('api helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns null when no user is stored', () => {
    expect(getStoredUser()).toBeNull();
    expect(getAuthToken()).toBeNull();
  });

  it('returns the stored auth token', () => {
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({ email: 'user@example.com', token: 'abc123' })
    );

    expect(getStoredUser()?.email).toBe('user@example.com');
    expect(getAuthToken()).toBe('abc123');
  });
});
