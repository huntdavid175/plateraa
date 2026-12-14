import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import BrixxCrypto from '../../modules/brixx-crypto/src/BrixxCryptoModule.web';

/** A verifier made the way the server's createPinVerifier() makes one. */
function serverVerifier(pin: string, iterations = 50_000): string {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, iterations, 32, 'sha256');
  return ['pbkdf2-sha256', iterations, salt.toString('base64url'), hash.toString('base64url')].join(
    '$',
  );
}

describe("the Windows app's offline PIN check", () => {
  it('accepts the right PIN and refuses a wrong one', async () => {
    const verifier = serverVerifier('482913');
    expect(await BrixxCrypto.verifyPinAsync(verifier, '482913')).toBe(true);
    expect(await BrixxCrypto.verifyPinAsync(verifier, '482914')).toBe(false);
  });

  it("agrees with the Tablet check's fixed verifier", async () => {
    const verifier =
      'pbkdf2-sha256$50000$cGxhdGVyYWEtc3Bpa2Utc2FsdC0wMQ$RcBljlPKWiO6ISgi4lFVgJQDq5xHoMMRryPISGj5it4';
    expect(await BrixxCrypto.verifyPinAsync(verifier, '482913')).toBe(true);
    expect(await BrixxCrypto.verifyPinAsync(verifier, '111111')).toBe(false);
  });

  it('refuses a verifier it does not understand', async () => {
    expect(await BrixxCrypto.verifyPinAsync('argon2$1$x$y', '482913')).toBe(false);
    expect(await BrixxCrypto.verifyPinAsync('pbkdf2-sha256$0$c2FsdA$aGFzaA', '482913')).toBe(false);
    expect(await BrixxCrypto.verifyPinAsync('pbkdf2-sha256$50000', '482913')).toBe(false);
  });
});
