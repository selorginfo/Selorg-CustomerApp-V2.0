/**
 * Access JWT expiry detection used before proactive refresh.
 */
import { isAccessJwtExpired } from '../src/utils/accessJwt';

function b64url(obj: object): string {
  return Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function jwtWithExp(expSeconds: number): string {
  return `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({ sub: 'u1', exp: expSeconds })}.sig`;
}

describe('isAccessJwtExpired', () => {
  it('treats a future exp as live', () => {
    const token = jwtWithExp(Math.floor(Date.now() / 1000) + 3600);
    expect(isAccessJwtExpired(token)).toBe(false);
  });

  it('treats a past exp as expired', () => {
    const token = jwtWithExp(Math.floor(Date.now() / 1000) - 60);
    expect(isAccessJwtExpired(token)).toBe(true);
  });

  it('treats exp inside the 30s skew window as expired', () => {
    const token = jwtWithExp(Math.floor(Date.now() / 1000) + 10);
    expect(isAccessJwtExpired(token)).toBe(true);
  });
});
