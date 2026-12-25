'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// 安装版只启动本程序所在目录的卸载器。命令行只能请求显示确认框。
function createUninstall({ app, dialog, parent, platform = process.platform, launch = spawn }) {
  const enabled = platform === 'win32' && app.isPackaged;
  let busy = false;
  async function request() {
    if (!enabled || busy) return false;
    busy = true;
    try {
      const exe = app.getPath('exe');
      const dir = path.dirname(exe);
      const file = path.basename(exe) === '黑洞助理.exe' &&
        ['Uninstall.exe', 'Uninstall 黑洞助理.exe'].map(name => path.join(dir, name))
          .find(candidate => fs.lstatSync(candidate, {throwIfNoEntry:false})?.isFile());
      if (!file) throw Error('missing');
      const options = {
        type: 'question', title: '卸载黑洞助理', message: '确定退出并卸载黑洞助理？',
        detail: '将移除程序、桌面和开始菜单快捷方式、右键菜单及开机启动项。保留本机个人数据和设置。请先保存正在编辑的内容。',
        buttons: ['取消', '卸载'], defaultId: 0, cancelId: 0, noLink: true
      };
      const win = parent();
      const result = await (win && !win.isDestroyed() && win.isVisible()
        ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options));
      if (result.response !== 1) return false;
      await new Promise((resolve, reject) => {
        const child = launch(file, ['/S'], { cwd: dir, shell: false, detached: true, stdio: 'ignore' });
        child.once('error', reject);
        child.once('spawn', () => { child.unref(); resolve(); });
      });
      app.quit();
      return true;
    } catch {
      dialog.showErrorBox('无法开始卸载', '请在 Windows 设置的「应用 → 已安装的应用」中找到黑洞助理，选择卸载。');
      return false;
    } finally {
      busy = false;
    }
  }
  return { enabled, request };
}

module.exports = { createUninstall };
