import { describe, it, expect } from 'vitest';
import { authHeaderFor, basicAuthHeader } from '../src/datev/auth';
import type { DatevConfig } from '../src/datev/types';

describe('basicAuthHeader', () => {
  it('builds a base64 Basic header from user:pass', () => {
    // base64("user:pass") === "dXNlcjpwYXNz"
    expect(basicAuthHeader('user', 'pass')).toBe('Basic dXNlcjpwYXNz');
  });

  it('round-trips back to user:pass', () => {
    const header = basicAuthHeader('Tobias', 's3cr€t');
    const decoded = Buffer.from(header.replace('Basic ', ''), 'base64').toString('utf8');
    expect(decoded).toBe('Tobias:s3cr€t');
  });

  it('handles a colon inside the password', () => {
    const decoded = Buffer.from(
      basicAuthHeader('u', 'a:b:c').replace('Basic ', ''),
      'base64',
    ).toString('utf8');
    expect(decoded).toBe('u:a:b:c');
  });
});

describe('authHeaderFor', () => {
  it('derives the header from a config', () => {
    const config: DatevConfig = {
      baseUrl: 'https://localhost:58452/datev/api/dms/v2',
      username: 'user',
      password: 'pass',
    };
    expect(authHeaderFor(config)).toBe('Basic dXNlcjpwYXNz');
  });
});
