'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createUninstall } = require('../uninstall');

// 模拟对话框和子进程，只使用临时占位文件，不启动任何卸载程序。
function setup(t, opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '黑洞 卸载测试-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const file = path.join(dir,opts.builder ? 'Uninstall 黑洞助理.exe' : 'Uninstall.exe');
  if (!opts.missing) fs.writeFileSync(file, 'fixture');
  const events = [];
  const action = createUninstall({
    platform: 'win32', parent: () => null,
    app: { isPackaged: !opts.dev, getPath: () => path.join(dir,'黑洞助理.exe'), quit: () => events.push('quit') },
    dialog: {
      showMessageBox: async arg => {
        events.push('ask');
        assert.equal(arg.defaultId,0);
        assert.equal(arg.cancelId,0);
        return {response:opts.cancel ? 0 : 1};
      },
      showErrorBox: () => events.push('error')
    },
    launch: (target,args,options) => {
      assert.equal(target,file);
      assert.deepEqual(args,['/S']);
      assert.equal(options.shell,false);
      events.push('run');
      const child = new EventEmitter();
      child.unref = () => events.push('unref');
      process.nextTick(() => child.emit(opts.fail ? 'error' : 'spawn',new Error()));
      return child;
    }
  });
  return {events, request:action.request};
}
test('开发版不卸载，取消或找不到卸载程序时不退出',async t => {
  for(const [o, result] of [[{dev:true},[]],[{cancel:true},['ask']],[{missing:true},['error']]]) {
    const {events,request} = setup(t,o);
    assert.equal(await request(),false);
    assert.deepEqual(events,result);
  }
});
test('两种安装版只启动一次，确认并启动成功后才退出',async t => {
  for (const builder of [false,true]) {
    const {events,request} = setup(t,{builder});
    assert.deepEqual(await Promise.all([request(),request()]),[true,false]);
    assert.deepEqual(events,['ask','run','unref','quit']);
  }
});
test('卸载程序无法启动时保留助理',async t => {
  const {events,request} = setup(t,{fail:true});
  assert.equal(await request(),false);
  assert.deepEqual(events,['ask','run','error']);
});
