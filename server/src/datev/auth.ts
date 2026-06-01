// OAuth2 client-credentials token acquisition with caching and skew-aware refresh.
// Pure aside from the injected Transport (HTTP) and Clock (time) — fully unit-testable.

import { DatevAuthError, type Clock, type DatevConfig, type Transport } from './types';

export interface OAuthToken {
  accessToken: string;
  tokenType: string;
  /** Epoch ms at which the token expires. */
  expiresAtEpochMs: number;
}

interface TokenResponseBody {
  access_token: string;
  token_type?: string;
  expires_in: number; // seconds
}

export class TokenManager {
  private cached: OAuthToken | null = null;

  constructor(
    private readonly config: DatevConfig,
    private readonly transport: Transport,
    private readonly clock: Clock,
    /** Refresh this many ms before actual expiry, to avoid using a token that
     *  expires mid-request. */
    private readonly skewMs = 60_000,
  ) {}

  /** Return a valid token, fetching/refreshing only when needed. */
  async getToken(): Promise<OAuthToken> {
    if (this.cached && this.clock() < this.cached.expiresAtEpochMs - this.skewMs) {
      return this.cached;
    }
    this.cached = await this.fetchToken();
    return this.cached;
  }

  /** Drop the cached token, forcing a fresh fetch on the next getToken (e.g. after 401). */
  invalidate(): void {
    this.cached = null;
  }

  private async fetchToken(): Promise<OAuthToken> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      ...(this.config.scopes?.length ? { scope: this.config.scopes.join(' ') } : {}),
    }).toString();

    const res = await this.transport({
      method: 'POST',
      url: this.config.tokenUrl,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body,
    });

    if (res.status !== 200) {
      throw new DatevAuthError(`Token request failed (${res.status})`, res.status, res.text);
    }

    let parsed: TokenResponseBody;
    try {
      parsed = JSON.parse(res.text) as TokenResponseBody;
    } catch {
      throw new DatevAuthError('Token response was not valid JSON', res.status, res.text);
    }
    if (!parsed.access_token || typeof parsed.expires_in !== 'number') {
      throw new DatevAuthError('Token response missing access_token/expires_in', res.status, res.text);
    }

    return {
      accessToken: parsed.access_token,
      tokenType: parsed.token_type ?? 'Bearer',
      expiresAtEpochMs: this.clock() + parsed.expires_in * 1000,
    };
  }
}
