'use strict';

const http = require('node:http');
const { randomBytes, randomInt } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SITE = 'https://shopifymgr.doub8.com';
const HOST = '127.0.0.1';
const PORT = 39763;
const statuses = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
const columns = new Set(['需求编号','需求优先级','需求类型等级','进展状态','需求名称','任务类型','需求明细数','需求发布人','需求发布时间','需求开始时间','预计完成日期','交稿截止时间','当前任务数','总任务数','任务已提交','剩余未提交数','审核状态','提交状态','需求状态','运营','运营人员','数量','项目']);
const integer = n => Number.isSafeInteger(n) && n >= 0 && n <= 10000000;
const nonce = () => randomBytes(32).toString('hex');

function makeDirectGuide() {
  const read = name => fs.readFileSync(path.join(__dirname, 'renderer', name), 'utf8');
  const run = '(' + read('erp-tab.js') + ')(' + read('erp-reader.js') + ', ' + PORT + ')';
  return read('erp-direct.html').replace('%%ACTION%%', () => 'javascript:' + encodeURIComponent(run));
}

// Only validated task fields cross into the renderer. Avoid forwarding arbitrary
// page data, markup, network errors, request headers or form contents.
function taskValue(value, status) {
  const { names, rows, counts } = value || {};
  if (!Array.isArray(names) || !names.includes('需求编号') || !names.includes('任务类型') ||
      names.length > columns.size || new Set(names).size !== names.length ||
      names.some(n => !columns.has(n)) || !Array.isArray(rows) || rows.length > 20000 ||
      !counts || !integer(counts[status]) || counts[status] !== rows.length ||
      value.complete !== true || value.warning) return null;
  const copy = {}, seen = new Set(), i = names.indexOf('需求编号');
  for (const key of statuses) {
    if (counts[key] === undefined) continue;
    if (!integer(counts[key])) return null;
    copy[key] = counts[key];
  }
  let size = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== names.length ||
        row.some(cell => typeof cell !== 'string' || cell.length > 8000 || (size += cell.length) > 5000000)) return null;
    const key = row[i].normalize('NFKC').trim().toLowerCase();
    if (!key || seen.has(key)) return null;
    seen.add(key);
  }
  return { names, rows, counts:copy, complete:true, warning:'' };
}

function reply(res, code, data = {}) {
  if (!res || res.destroyed || res.writableEnded) return;
  res.writeHead(code, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff' });
  res.end(code === 204 ? undefined : JSON.stringify(data));
}

async function json(req, max) {
  if (Number(req.headers['content-length']) > max) throw Error();
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    if ((size += chunk.length) > max) throw Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// No listener at startup. An explicit action opens a brief pairing window.
// One browser tab, one in-memory token and at most one in-flight task query.
function directLink(emit, { port = PORT, pairMs = 180000, idleMs = 100000 } = {}) {
  let current = null;

  function notify(s, message) {
    if (s === current) emit({session:s.session, ...message});
  }
  function end(reason) {
    const s = current;
    if (!s) return;
    current = null;
    clearTimeout(s.timeout);
    clearTimeout(s.pollTimer);
    clearTimeout(s.closedTab);
    reply(s.poll, 200, {kind:'stop'});
    s.server.close();
    // Do not keep clients alive after disconnect, including incomplete requests.
    s.server.closeAllConnections();
    if (reason) emit({session:s.session, kind:'lost', reason});
  }
  function arm(s) {
    clearTimeout(s.timeout);
    s.timeout = setTimeout(() => {
      if (s === current) end(s.approved ? 'offline' : 'timeout');
    }, s.approved ? idleMs : pairMs);
  }
  function deliver(s) {
    if (!s.poll || !s.out || s.poll.destroyed) return;
    clearTimeout(s.pollTimer);
    reply(s.poll, 200, s.out);
    s.poll = s.out = null;
  }
  function command({session,kind,id,status} = {}) {
    const s = current;
    if (!s || session !== s.session) return;
    if (kind === 'stop') return end();
    if (kind === 'approve' && s.token && !s.approved) {
      s.approved = true;
      arm(s);
      return;
    }
    if (!s.approved || !Number.isSafeInteger(id) || id < 1 || !statuses.includes(status)) return;
    if (kind === 'read' && !s.active && id > s.lastId) {
      s.lastId = id;
      s.active = {id,status};
      s.out = {kind,id,status};
    } else if (kind === 'cancel' && s.active?.id === id && s.active.status === status) {
      s.cancelling = true;
      s.out = {kind,id,status};
    } else return;
    deliver(s);
  }

  async function handle(s, req, res) {
    const h = req.headers;
    if (current !== s || req.socket.remoteAddress !== HOST || h.host !== HOST + ':' + s.port ||
        h.origin !== SITE || !['/pair','/poll','/event','/leave'].includes(req.url)) return reply(res,403);
    res.setHeader('Access-Control-Allow-Origin', SITE);
    res.setHeader('Vary','Origin');
    if (req.method === 'OPTIONS') {
      if (h['access-control-request-method'] !== 'POST') return reply(res,403);
      res.setHeader('Access-Control-Allow-Methods','POST');
      res.setHeader('Access-Control-Allow-Headers','content-type, x-blackhole-session');
      res.setHeader('Access-Control-Allow-Private-Network','true');
      res.setHeader('Access-Control-Max-Age','300');
      return reply(res,204);
    }
    if (req.method !== 'POST') return reply(res,415);
    // pagehide may finish between a CORS preflight and the actual request.
    // Allow only a small, authenticated disconnect notice as a simple POST.
    if (req.url === '/leave' && h['content-type'] === 'text/plain') {
      const bye = await json(req,128);
      if (current !== s || !s.token || bye?.token !== s.token) return reply(res,403);
      reply(res,200);
      return end('offline');
    }
    if (h['content-type'] !== 'application/json') return reply(res,415);
    const pairing = req.url === '/pair';
    if (!pairing && (!s.token || h['x-blackhole-session'] !== s.token)) return reply(res,403);
    if (req.url === '/event' && !s.approved) return reply(res,403);
    const body = await json(req, req.url === '/event' ? 18000000 : 512);
    if (s !== current || !body || typeof body !== 'object') return reply(res,400);
    if (pairing) {
      if (s.token) return reply(res,409);
      // 直连书签自带完整分页脚本。提示替换旧书签，同时保留配对窗口。
      if (body.version === 1 || (body.version === 2 && body.reader !== 3)) {
        notify(s,{kind:'outdated'});
        return reply(res,409);
      }
      if (body.version !== 2) return reply(res,400);
      s.token = nonce();
      const code = String(randomInt(100000,1000000));
      arm(s);
      notify(s,{kind:'pair',code});
      return reply(res,200,{code,token:s.token});
    }
    if (req.url === '/leave') {
      reply(res,200);
      return end('offline');
    }
    if (s.approved) arm(s);
    if (req.url === '/poll') {
      if (s.poll && !s.poll.destroyed) return reply(res,409);
      clearTimeout(s.closedTab);
      s.poll = res;
      const release = () => {
        if (s.poll !== res) return;
        clearTimeout(s.pollTimer);
        s.poll = null;
      };
      res.on('close',()=>{
        if (s.poll !== res || current !== s) return;
        release();
        if (!res.writableEnded) {
          s.closedTab=setTimeout(()=>{if (current===s && !s.poll) end('offline');},1500);
        }
      });
      s.pollTimer = setTimeout(() => {
        release();
        reply(res,200,{kind:'wait',approved:s.approved});
      },12000);
      return deliver(s);
    }
    const {id,status,kind} = body;
    if (!s.active || id !== s.active.id || status !== s.active.status) return reply(res,200,{stale:true});
    const msg = {id,status,kind};
    if (kind === 'progress') {
      if (!integer(body.p?.pages) || !integer(body.p?.rows)) return reply(res,400);
      const p={pages:body.p.pages,rows:body.p.rows};
      if (body.p.scroll === true && integer(body.p.total) && body.p.total >= p.rows) {
        p.scroll=true;
        p.total=body.p.total;
      }
      if (!s.cancelling) notify(s,{...msg,p});
      return reply(res,200);
    }
    if (!['result','cancelled','failed','expired'].includes(kind)) return reply(res,400);
    if (kind === 'expired') {
      reply(res,200);
      return end('expired');
    }
    if (s.cancelling) msg.kind = 'cancelled';
    else if (kind === 'result') {
      msg.value = taskValue(body.value,status);
      if (!msg.value) {
        msg.kind='failed';
        msg.message='本次明细不完整或与 ERP 数量不符。请重新搜索后再拉取。';
      }
    } else if (kind === 'failed') {
      msg.message = typeof body.message === 'string' ? body.message.slice(0,160) : '读取任务失败。';
    } else return reply(res,400);
    s.active = s.out = null;
    s.cancelling = false;
    notify(s,msg);
    reply(res,200);
  }

  function open() {
    if (current) return Promise.resolve({ok:false,reason:'busy'});
    return new Promise(resolve => {
      const s = current = {session:nonce(),lastId:0,approved:false};
      s.server = http.createServer({requestTimeout:20000,headersTimeout:10000}, (req,res) => {
        handle(s,req,res).catch(() => reply(res,400));
      });
      s.server.maxConnections=12;
      s.server.on('error',err => {
        const reason = err.code === 'EADDRINUSE' ? 'busy' : 'network';
        if (s === current) end(reason);
        resolve({ok:false,reason});
      });
      s.server.listen(port,HOST,()=>{
        if (current !== s) {
          s.server.close();
          return resolve({ok:false,reason:'offline'});
        }
        s.port=s.server.address().port;
        arm(s);
        resolve({ok:true,session:s.session,port:s.port});
      });
    });
  }
  return {open, command, end};
}

function registerDirect({ipcMain, shell, getMainWindow, fromAssistant, loginURL}) {
  let guide;
  const link=directLink(message=>{
    const sender=getMainWindow()?.webContents;
    if (sender && !sender.isDestroyed() && fromAssistant({sender,senderFrame:sender.mainFrame}))
      sender.send('direct-event',message);
  });
  ipcMain.handle('direct-open',event=>fromAssistant(event) ? link.open() : {ok:false});
  ipcMain.handle('direct-help',async(event,action)=>{
    if (!fromAssistant(event)) return false;
    try {
      if (action==='login') {
        await shell.openExternal(loginURL);
        return true;
      }
      if (action!=='guide') return false;
      if (!guide) guide=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'blackhole-connect-')),'黑洞助理-直连浏览器.html');
      if (!fs.existsSync(guide)) fs.writeFileSync(guide,makeDirectGuide(),{mode:0o600,flag:'wx'});
      return !await shell.openPath(guide);
    } catch {
      return false;
    }
  });
  const command=(event,request)=>{
    if (fromAssistant(event) && request) link.command(request);
  };
  ipcMain.on('direct-command',command);
  return {
    reset:()=>link.end(),
    dispose(){
      link.end();
      ipcMain.removeHandler('direct-open');
      ipcMain.removeHandler('direct-help');
      ipcMain.removeListener('direct-command',command);
      if (guide) {
        try { fs.unlinkSync(guide);fs.rmdirSync(path.dirname(guide)); } catch {}
      }
    }
  };
}
module.exports={makeDirectGuide,directLink,registerDirect};
