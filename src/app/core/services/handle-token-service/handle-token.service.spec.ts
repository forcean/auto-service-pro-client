import { HandleTokenService } from './handle-token.service';

describe('HandleTokenService', () => {
  const serviceFor = (payload: string) =>
    new HandleTokenService({ getAccessToken: () => `eyJhbGciOiJIUzI1NiJ9.${payload}.signature` } as any);

  it('reads the role from a token payload that uses base64url characters', () => {
    // {"publicId":"forceowner?","role":"SO"}: base64url with "_" and no padding.
    const service = serviceFor('eyJwdWJsaWNJZCI6ImZvcmNlb3duZXI_Iiwicm9sZSI6IlNPIn0');

    expect(service.getRole()).toBe('SO');
    expect(service.getUsername()).toBe('forceowner?');
  });

  it('reads a payload with "-"', () => {
    // {"publicId":"~~~","role":"SO"}
    expect(serviceFor('eyJwdWJsaWNJZCI6In5-fiIsInJvbGUiOiJTTyJ9').getUsername()).toBe('~~~');
  });

  it('returns no role for a malformed token', () => {
    expect(serviceFor('not-json').getRole()).toBeFalsy();
  });
});
