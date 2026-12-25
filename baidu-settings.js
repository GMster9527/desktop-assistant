'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function validate(input) {
  const appid = typeof input?.appid === 'string' ? input.appid.trim() : '';
  const secret = typeof input?.secret === 'string' ? input.secret.trim() : '';
  if (!/^[0-9]{1,64}$/.test(appid)) throw new Error('请输入数字格式的百度 APP ID');
  if (!/^[!-~]{1,256}$/.test(secret)) throw new Error('请输入有效的百度密钥，不要包含空格或换行');
  return { appid, secret };
}

function canEncrypt(safeStorage) {
  try {
    if (!safeStorage?.isEncryptionAvailable()) return false;
    // Linux 的 basic_text 后端使用固定密码，不能用于持久保存用户密钥。
    if (process.platform === 'linux') {
      const backend = safeStorage.getSelectedStorageBackend?.();
      if (backend === 'basic_text' || backend === 'unknown') return false;
    }
    return typeof safeStorage.encryptString === 'function' &&
      typeof safeStorage.decryptString === 'function';
  } catch {
    return false;
  }
}

// 仅在主进程使用。调用方可把 status 的结果传给页面，不要传递 credentials。
function createBaiduSettings({ safeStorage, directory }) {
  const file = path.join(directory, 'baidu-translate.bin');
  const sessionWarning = '系统加密不可用，密钥仅在本次运行中有效。此前保存的配置不会被覆盖。';
  let current = null;
  let loaded = false;
  let persistent = false;
  let warning = '';

  function load() {
    if (loaded || !canEncrypt(safeStorage)) return;
    loaded = true;
    try {
      const bytes = fs.readFileSync(file);
      current = validate(JSON.parse(safeStorage.decryptString(bytes)));
      persistent = true;
    } catch (error) {
      if (error.code !== 'ENOENT') warning = '无法读取已保存的百度翻译配置，请重新填写或清除。';
    }
  }

  function status() {
    load();
    const canPersist = canEncrypt(safeStorage);
    const message = warning || (canPersist ? '' : sessionWarning);
    return {
      configured: current !== null,
      appid: current?.appid || '',
      persistent,
      canPersist,
      ...(message && { warning: message })
    };
  }

  function save(input) {
    const next = validate(input);
    const persist = canEncrypt(safeStorage);
    if (persist) {
      // 先加密，再在同目录中原子替换。写入失败不改变已有凭据。
      const temp = file + '.' + randomUUID() + '.tmp';
      try {
        const bytes = safeStorage.encryptString(JSON.stringify(next));
        if (!Buffer.isBuffer(bytes) || !bytes.length) throw new Error();
        fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
        fs.writeFileSync(temp, bytes, { flag: 'wx', mode: 0o600 });
        fs.renameSync(temp, file);
      } catch {
        try { fs.rmSync(temp, { force: true }); } catch { /* 不转发底层错误 */ }
        throw new Error('无法安全保存百度翻译配置，请检查系统密钥服务及目录权限');
      }
    }
    loaded = true;
    current = next;
    persistent = persist;
    warning = persist ? '' : sessionWarning;
    return status();
  }

  function clear() {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      throw new Error('未能清除百度翻译配置，请检查目录权限');
    }
    loaded = true;
    current = null;
    persistent = false;
    warning = '';
    return status();
  }

  function credentials() {
    load();
    return current && { ...current };
  }

  return { status, save, clear, credentials };
}

module.exports = { createBaiduSettings };
