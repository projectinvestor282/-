'use strict';
const fsDefault = require('node:fs');
const pathDefault = require('node:path');
const ALLOWED = new Set(['alphaVantageApiKey']);
const MAX_LENGTH = 128;

function createSecureSecrets(options = {}) {
  const safeStorage = options.safeStorage;
  const fs = options.fs || fsDefault;
  const path = options.path || pathDefault;
  const filePath = options.filePath || (options.userDataPath ? path.join(options.userDataPath, 'secure-secrets.bin') : null);
  if (!filePath) throw new Error('A dedicated secure-secrets file path is required');
  function assertName(name) { if (!ALLOWED.has(name)) throw new Error('Unsupported secret name'); }
  function requireEncryption() {
    try { if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function' || !safeStorage.isEncryptionAvailable()) throw new Error(); }
    catch (_) { throw new Error('Secure encryption is unavailable; secrets cannot be stored or read'); }
    if (typeof safeStorage.encryptString !== 'function' || typeof safeStorage.decryptString !== 'function') throw new Error('Secure encryption is unavailable; secrets cannot be stored or read');
  }
  function readCipher() {
    try {
      const data = fs.readFileSync(filePath);
      if (!Buffer.isBuffer(data) || data.length < 1 || data.length > 65536) throw new Error();
      return data;
    } catch (error) {
      if (error && error.code === 'ENOENT') return null;
      throw new Error('Stored secret is corrupt or unreadable');
    }
  }
  function get(name) {
    assertName(name); requireEncryption();
    const encrypted = readCipher(); if (!encrypted) return null;
    try { const value = safeStorage.decryptString(encrypted); if (typeof value !== 'string' || !value.trim() || value.length > MAX_LENGTH) throw new Error(); return value; }
    catch (_) { throw new Error('Stored secret is corrupt or cannot be decrypted'); }
  }
  function set(name, value) {
    assertName(name); requireEncryption();
    if (typeof value !== 'string' || !value.trim() || value.length > MAX_LENGTH) throw new Error('Secret must be non-blank and at most 128 characters');
    let encrypted;
    try { encrypted = safeStorage.encryptString(value); } catch (_) { throw new Error('Secure encryption failed; secret was not stored'); }
    if (!Buffer.isBuffer(encrypted) || !encrypted.length) throw new Error('Secure encryption failed; secret was not stored');
    const dir = path.dirname(filePath), temp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.writeFileSync(temp, encrypted, { mode: 0o600, flag: 'wx' });
      try { fs.chmodSync(temp, 0o600); } catch (_) {}
      fs.renameSync(temp, filePath);
      try { fs.chmodSync(filePath, 0o600); } catch (_) {}
    } catch (_) {
      try { fs.unlinkSync(temp); } catch (_) {}
      throw new Error('Could not securely persist secret');
    }
    return true;
  }
  function clear(name) {
    assertName(name);
    try { fs.unlinkSync(filePath); } catch (error) { if (error?.code !== 'ENOENT') throw new Error('Could not clear stored secret'); }
    return true;
  }
  function status(name) {
    assertName(name);
    let available = false;
    try { available = !!safeStorage?.isEncryptionAvailable?.(); } catch (_) {}
    if (!available) return { available: false, configured: false, error: 'encryption-unavailable' };
    try { return { available: true, configured: !!get(name), error: null }; }
    catch (_) { return { available: true, configured: false, error: 'stored-secret-unreadable' }; }
  }
  return Object.freeze({ get, set, clear, status });
}
module.exports = { createSecureSecrets };
