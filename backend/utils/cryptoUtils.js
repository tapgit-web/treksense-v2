const crypto = require('crypto');

const PBKDF2_ITERATIONS = 100000;
const PBKDF2_KEYLEN = 32;
const PBKDF2_DIGEST = 'sha256';

/**
 * Derive a 32-byte encryption key from a secret or password using PBKDF2-SHA256.
 */
const deriveKey = (secret, saltBuffer) => {
  return crypto.pbkdf2Sync(String(secret), saltBuffer, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST);
};

/**
 * Hash a password using salted PBKDF2-SHA256.
 * Format: pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>
 */
const hashPasswordPBKDF2 = (plainPassword) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(String(plainPassword), salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST)
    .toString('hex');
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
};

/**
 * Verify a plain password against a salted PBKDF2-SHA256 hash.
 */
const verifyPasswordPBKDF2 = (plainPassword, storedHash) => {
  if (!storedHash || !storedHash.startsWith('pbkdf2_sha256$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = parseInt(parts[1], 10);
  const salt = parts[2];
  const expectedHex = parts[3];
  const actualBuf = crypto.pbkdf2Sync(
    String(plainPassword),
    salt,
    iterations,
    Buffer.from(expectedHex, 'hex').length,
    PBKDF2_DIGEST
  );
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
};

/**
 * Encrypt sensitive JSON/text with AES-256-GCM using a password or server master key.
 */
const encryptAESGCM = (plaintext, secret = process.env.JWT_SECRET || 'temptrek_master_key_2026') => {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = deriveKey(secret, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    alg: 'aes-256-gcm',
    kdf: 'pbkdf2-sha256',
    iterations: PBKDF2_ITERATIONS,
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: authTag.toString('hex'),
    data: encrypted.toString('base64'),
  };
};

/**
 * Decrypt AES-256-GCM payload encrypted by encryptAESGCM.
 */
const decryptAESGCM = (payload, secret = process.env.JWT_SECRET || 'temptrek_master_key_2026') => {
  if (!payload || !payload.salt || !payload.iv || !payload.tag || !payload.data) {
    throw new Error('Invalid encrypted archive format.');
  }
  const salt = Buffer.from(payload.salt, 'hex');
  const iv = Buffer.from(payload.iv, 'hex');
  const tag = Buffer.from(payload.tag, 'hex');
  const key = deriveKey(secret, salt);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.data, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

/**
 * Compute deterministic SHA-256 hash for tamper-evident audit log chaining.
 */
const computeAuditEntryHash = ({ sequence, timestamp, userEmail, action, target, details, previousHash }) => {
  const canonical = JSON.stringify({
    sequence,
    timestamp: new Date(timestamp).toISOString(),
    userEmail: String(userEmail || ''),
    action: String(action || ''),
    target: String(target || ''),
    details: String(details || ''),
    previousHash: String(previousHash || 'GENESIS'),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
};

module.exports = {
  hashPasswordPBKDF2,
  verifyPasswordPBKDF2,
  encryptAESGCM,
  decryptAESGCM,
  computeAuditEntryHash,
};
