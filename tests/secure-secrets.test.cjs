'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSecureSecrets } = require('../electron/secure-secrets.cjs');
function setup(t, available=true) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stockmind-secrets-')), file=path.join(dir,'private','secret.bin');
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const safeStorage={isEncryptionAvailable:()=>available,encryptString:s=>Buffer.from(`cipher:${Buffer.from(s).toString('base64')}`),decryptString:b=>{const s=b.toString();if(!s.startsWith('cipher:'))throw new Error('bad cipher');return Buffer.from(s.slice(7),'base64').toString();}};
  return {dir,file,secrets:createSecureSecrets({safeStorage,filePath:file})};
}
test('persists encrypted bytes only, retrieves key, reports status and clears', t=>{
  const {file,secrets}=setup(t); const secret='Alpha-Vantage-private-key';
  assert.deepEqual(secrets.status('alphaVantageApiKey'),{available:true,configured:false,error:null});
  secrets.set('alphaVantageApiKey',secret);
  const bytes=fs.readFileSync(file); assert.ok(!bytes.toString().includes(secret)); assert.match(bytes.toString(),/^cipher:/);
  assert.equal(secrets.get('alphaVantageApiKey'),secret); assert.deepEqual(secrets.status('alphaVantageApiKey'),{available:true,configured:true,error:null});
  if(process.platform!=='win32') assert.equal(fs.statSync(file).mode & 0o777,0o600);
  secrets.clear('alphaVantageApiKey'); assert.equal(secrets.get('alphaVantageApiKey'),null);
});
test('fails closed if encryption unavailable and validates names and values',t=>{
  const {secrets}=setup(t,false);
  assert.throws(()=>secrets.set('alphaVantageApiKey','abc'),/encryption is unavailable/);
  assert.throws(()=>secrets.get('alphaVantageApiKey'),/encryption is unavailable/);
  assert.throws(()=>secrets.get('otherKey'),/Unsupported/);
  const active=setup(t,true).secrets;
  for(const value of ['', '   ', 'x'.repeat(129)]) assert.throws(()=>active.set('alphaVantageApiKey',value),/non-blank/);
});
test('corrupted ciphertext is not returned and status fails closed',t=>{
  const {file,secrets}=setup(t); fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,'plaintext-secret');
  assert.throws(()=>secrets.get('alphaVantageApiKey'),/corrupt|decrypted/);
  assert.deepEqual(secrets.status('alphaVantageApiKey'),{available:true,configured:false,error:'stored-secret-unreadable'});
});
