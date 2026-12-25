'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createBaiduSettings } = require('../baidu-settings');

const first = { appid: '00123456789012345678', secret: 'mock-only-credential' };
const second = { appid: '987654321', secret: 'mock-only-updated' };

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-settings-'));
  t.after(() => fs.rmSync(directory, { force: true, recursive: true }));
  // 模拟密钥服务，测试文件中只写占位标识。
  const store = new Map();
  const safeStorage = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString(plain) {
      const key = 'test-token-' + store.size;
      store.set(key, plain);
      return Buffer.from(key);
    },
    decryptString(bytes) {
      const key = bytes.toString();
      if (!store.has(key)) throw new Error(first.secret);
      return store.get(key);
    }
  };
  const file = path.join(directory, 'baidu-translate.bin');
  const open = () => createBaiduSettings({ safeStorage, directory });
  return { directory, file, safeStorage, open };
}

test('encrypted round trip, isolated copies, replacement and clear', t => {
  const { directory, file, open } = fixture(t);
  const settings = open();
  const empty = { configured: false, appid: '', persistent: false, canPersist: true };
  assert.deepEqual(settings.status(), empty);
  assert.equal(settings.credentials(), null);
  const status = settings.save({ appid: ' ' + first.appid, secret: first.secret + ' ' });
  assert.deepEqual(status, { ...empty, appid: first.appid, configured: true, persistent: true });
  assert.deepEqual(fs.readdirSync(directory), [path.basename(file)]);
  assert.equal(fs.readFileSync(file, 'utf8'), 'test-token-0');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o077, 0);
  const again = open();
  assert.deepEqual(again.credentials(), first);
  again.credentials().secret = 'changed';
  assert.deepEqual(again.credentials(), first);
  again.save(second);
  assert.deepEqual(open().credentials(), second);
  assert.deepEqual(again.clear(), empty);
  assert.deepEqual(again.clear(), empty);
  assert.equal(open().credentials(), null);
  assert.deepEqual(fs.readdirSync(directory), []);
});

test('invalid input and encryption errors preserve the last good value and redact errors', t => {
  const { open, directory, safeStorage } = fixture(t);
  const settings = open();
  settings.save(first);
  for (const input of [null, {}, { ...second, appid: 42 }, { ...second, appid: 'abc' },
    { ...second, secret: '  ' }, { ...second, secret: 'a\nb' }, { ...second, secret: 'a'.repeat(257) }]) {
    assert.throws(() => settings.save(input), err => !err.message.includes(second.secret));
  }
  safeStorage.encryptString = () => { throw new Error(second.secret); };
  assert.throws(() => settings.save(second), err => !err.message.includes(second.secret));
  assert.deepEqual(settings.credentials(), first);
  assert.deepEqual(open().credentials(), first);
  assert.equal(fs.readdirSync(directory).length, 1);
});

test('unavailable vault and basic_text never persist or overwrite previous settings', t => {
  const { file, safeStorage, open } = fixture(t);
  open().save(first);
  const old = fs.readFileSync(file);
  if (process.platform === 'linux') {
    safeStorage.getSelectedStorageBackend = () => 'basic_text';
    assert.equal(open().save(second).canPersist, false);
    assert.equal(open().credentials(), null);
  }
  safeStorage.isEncryptionAvailable = () => false;
  const session = open();
  const result = session.save(second);
  assert.equal(result.configured, true);
  assert.equal(result.canPersist, false);
  assert.equal(result.persistent, false);
  assert.match(result.warning, /本次/);
  assert.ok(!JSON.stringify(result).includes(second.secret));
  assert.deepEqual(session.credentials(), second);
  assert.deepEqual(fs.readFileSync(file), old);
  assert.equal(open().credentials(), null);
  session.clear();
  assert.equal(fs.existsSync(file), false);
  assert.equal(session.credentials(), null);
  safeStorage.isEncryptionAvailable = () => { throw new Error('locked'); };
  assert.equal(open().save(first).canPersist, false);
  assert.equal(fs.existsSync(file), false);
});

test('unreadable settings report a sanitized warning and support recovery', t => {
  const { open, file } = fixture(t);
  fs.writeFileSync(file, 'unrecognized');
  const settings = open();
  assert.equal(settings.credentials(), null);
  assert.match(settings.status().warning, /无法读取/);
  assert.ok(!JSON.stringify(settings.status()).includes(first.secret));
  assert.equal(settings.save(first).warning, undefined);
  assert.deepEqual(open().credentials(), first);
});

test('failed file replacement cleans temporary bytes and does not claim success', t => {
  const { open, file, directory } = fixture(t);
  fs.mkdirSync(file);
  const settings = open();
  assert.throws(() => settings.save(first), /无法安全保存/);
  assert.throws(() => settings.clear(), /未能清除/);
  assert.deepEqual(fs.readdirSync(directory), [path.basename(file)]);
  assert.equal(settings.status().configured, false);
});
