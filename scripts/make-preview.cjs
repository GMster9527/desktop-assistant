const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const code = read('renderer/index.html')
const data={
 'stats.operators':['小林','Mia','周然'],
 snippets:['拍摄需求确认','交付进度同步','本周拍摄清单','视频初稿反馈'].map((title,i)=>({title,id:'sample'+i,pinned:i===0,content:['已收到本次拍摄需求，请确认产品到样时间、场景要求和横竖屏比例。','本批次素材已整理到共享文件夹，请查收。如有修改建议，可以直接标注对应的时间点。','场景布置、道具清点、产品特写、操作演示、包装展示。','第一版视频剪辑已完成，麻烦核对字幕与片尾信息。'][i]})),
 links:[{id:'a1',name:'项目仓库',url:'https://github.com/GMster9527/desktop-assistant',pinned:true},{id:'a2',name:'Electron',url:'https://www.electronjs.org/'}],
 memos:[{id:'m1',title:'拍摄前检查',content:'确认样品颜色、备用电池和存储卡。拍摄前先录一段环境音。',time:'2026/12/19 10:00:00'},{id:'m2',title:'下周排期',content:'周一核对产品清单，周三整理第一批素材。',time:'2026/12/18 16:00:00'}]
}

// Preview host only. The app's renderer and packaged files stay unchanged.
function desktop(sample) {
  const now=new Date()
  const seed = []
  for (const back of [0,1]) {
    const date=new Date(now.getFullYear(),now.getMonth()-back,1)
    const mm=date.getFullYear()+'-'+String(1+date.getMonth()).padStart(2,'0')
    const list=back?[16,8,6,8,6,3]:[8,4,2,6,5,3]
    list.forEach((quantity,i)=>{
      const day=String(i+1).padStart(2,'0')
      seed.push({id:'seed-'+(i+back*10),month:mm,requestNo:mm.slice(2).replace('-','')+'-0'+day,
        startDate:mm+'-'+day,doneDate:back||i<4?mm+'-'+String(i+2).padStart(2,'0'):'',
        operator:sample['stats.operators'][i%3],quantity,type:['常规视频','宠物视频','活动视频'][i%3],needShoot:i%3===1?'需要':'无需'})
    })
  }
  sample['stats.rows']=seed
  const previewData = new Map(Object.entries(sample).map(([key, value]) => [key, JSON.stringify(value)]))
  let db
  const prefix='orbit.assistant.v1.'
  try{
    db=window.localStorage
    for(const [key,value] of previewData) {
      if(key.startsWith('stats.') && db.getItem(prefix+key)===null) db.setItem(prefix+key,value)
    }
  }catch{
    db=null
  }
  const persisted=key=>db&&key.startsWith('stats.')
  const byID = id => document.getElementById(id)
  const stage = byID('stage')
  const host = byID('ball')
  const menu = byID('ball-menu')
  const menuButton = byID('demo-menu')
  const toggle = byID('demo-toggle')
  const restore = byID('demo-open')
  const hint = byID('demo-hint')
  const clamp = (value, max) => Math.max(0, Math.min(Math.round(value), max))
  let onMode, onLayout, autoShow, expanded, offset, virtualPin = false
  let x = 0, y = 0, positioned = false

  function moveBall() {
    expanded = null
    const rest = Number(getComputedStyle(host).getPropertyValue('--rest')) || 1
    const ballPad = Math.ceil(35 * rest * 1.04) - 30
    const pad = Math.max(0, Math.min(ballPad, (stage.clientWidth - 64) / 2, (stage.clientHeight - 64) / 2))
    x = pad + clamp(x - pad, stage.clientWidth - 64 - 2 * pad)
    y = pad + clamp(y - pad, stage.clientHeight - 64 - 2 * pad)
    Object.assign(host.style, { left: x+'px', top: y+'px', width:'64px', height:'64px' })
  }
  function centerBall() {
    if (stage.hidden) return
    x = (stage.clientWidth - 64) / 2
    y = (stage.clientHeight - 64) / 2
    moveBall()
  }
  centerBall()

  function ballMode() {
    stage.hidden = false
    restore.hidden = true
    moveBall()
    onMode('ball')
  }
  function updateToolbar() {
    const panel = host.hidden && !stage.hidden
    toggle.hidden = stage.hidden
    toggle.textContent = stage.hidden ? '恢复悬浮球' : (panel ? '收起面板' : '打开面板')
    menuButton.hidden = stage.hidden || panel
    hint.hidden = panel
    if(stage.hidden) {
      hint.textContent = '悬浮球已隐藏到模拟托盘'
      return
    }
    hint.innerHTML = byID('instructions').innerHTML
  }
  const observe = new MutationObserver(updateToolbar)
  for (const node of [host, menu, stage]) observe.observe(node, {attributes:true, attributeFilter:['hidden']})
  updateToolbar()

  window.api = {
    onModeChanged: fn => { onMode = fn },
    onBallMenuLayout: fn => { onLayout = fn },
    hide() {
      stage.hidden = true
      restore.hidden = false
      offset = null
    },
    showPanel() {
      stage.hidden = false
      restore.hidden = true
      virtualPin = false
      onMode('panel')
    },
    toggleMode: async () => { moveBall(); requestAnimationFrame(()=>{ if(!expanded && !host.hidden) moveBall() });return 'ball' },
    toggleOnTop: async () => {
      virtualPin = !virtualPin
      toast('预览仅演示图钉状态')
      return virtualPin
    },
    openBallMenu: async () => {
      if (stage.hidden || host.hidden) return null
      const size = Math.min(530, stage.clientWidth, stage.clientHeight)
      const left = clamp(x + 32 - size / 2, stage.clientWidth - size)
      const top = clamp(y + 32 - size / 2, stage.clientHeight - size)
      expanded = {left, top, size}
      Object.assign(host.style, { left:left+'px', top:top+'px', width:size+'px', height:size+'px' })
      onLayout({ left:x-left, top:y-top, size })
      return 'radial'
    },
    closeBallMenu: moveBall,
    ballContextMenu: () => toast('右键系统菜单仅在桌面应用中可用'),
    beginDrag(left, top) {
      // 菜单展开不改变 x、y，直接从按下位置继续拖动。
      moveBall()
      positioned = true
      offset = {left, top}
    },
    endDrag() { offset = null },
    getBallPos: () => [x, y],
    setBallPos(nx, ny) { x = nx; y = ny; moveBall() },
    copyText: async text => {
      try { await navigator.clipboard.writeText(text); return true } catch { return false }
    },
    openUrl: async url => { toast('预览不打开外部网页 · '+new URL(url).hostname); return true }
  }
  window.addEventListener('pointermove', e => {
    if (!offset) return
    const rect = stage.getBoundingClientRect()
    x = e.clientX - rect.left - offset.left
    y = e.clientY - rect.top - offset.top
    moveBall()
  })
  let resizeFrame
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame=requestAnimationFrame(()=>{
      if(stage.hidden || host.hidden || stage.clientWidth<170 || stage.clientHeight<170) return
      resetMenu()
      positioned ? moveBall() : centerBall()
    })
  })
  restore.onclick = ballMode
  toggle.onclick = () => {
    if (stage.hidden) ballMode()
    else if (!host.hidden) window.api.showPanel()
    else ballMode()
  }
  menuButton.onclick = () => {
    resetMenu()
    clearTimeout(autoShow)
    autoShow = setTimeout(() => expandOrbit(), 165)
  }
  document.addEventListener('keydown', event => {
    clearTimeout(autoShow)
    if (event.ctrlKey && event.altKey && event.code === 'KeyA') {
      event.preventDefault()
      toggle.click()
    }
  })
  document.addEventListener('pointerdown', event => {
    clearTimeout(autoShow)
    if (!stage.hidden && !host.hidden && !event.target.closest('#ball-button,[data-quick],#demo-menu')) resetMenu()
  }, true)
  host.addEventListener('mouseenter', () => clearTimeout(autoShow))
  function showExample() {
    clearTimeout(autoShow)
    if (modal.open) closeModal()
    if (!location.hash || ['#tasks','#levels','#webdata'].includes(location.hash)) {
      openPanel(location.hash.slice(1)||'tasks')
      return
    }
    if (location.hash==='#translate') { openPanel('translate'); return }
    if (location.hash==='#styles'||location.hash==='#stats') {
      openPanel('stats')
      if(location.hash==='#styles') byID('style-trigger').click()
      return
    }
    if(host.hidden || stage.hidden) ballMode()
    resetMenu()
    if(location.hash==='#corner'){
      x=stage.clientWidth
      y=stage.clientHeight
      positioned=true
      moveBall()
    } else if (!positioned) centerBall()
    autoShow = setTimeout(() => {
      if (!host.hidden && !stage.hidden && menu.hidden) expandOrbit()
    }, 280)
  }
  window.addEventListener('DOMContentLoaded',showExample,{once:true})
  window.addEventListener('hashchange',showExample)
  return {
    getItem: key => persisted(key)?db.getItem(prefix+key):(previewData.get(key) ?? null),
    setItem: (key, value) => persisted(key)?db.setItem(prefix+key,value):previewData.set(key, value),
    removeItem: key => persisted(key)?db.removeItem(prefix+key):previewData.delete(key),
    persistent:!!db
  }
}

const style = fs.readFileSync(path.join(__dirname,'preview.css'),'utf8')
const header = `<body>
  <div id="demo" aria-label="悬浮球预览">
    <div id="demo-copy"><img src="../assets/lens.png" alt=""><strong>黑洞助理</strong></div>
    <div id="demo-actions">
      <button id="demo-menu" aria-controls="ball-menu"><svg class="icon" viewBox="0 0 24 24"><path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/></svg>重播动画</button>
      <button id="demo-toggle">打开面板</button>
    </div>
  </div>
  <button id="demo-open" hidden>恢复悬浮球</button>
  <div id="stage">`
const instructions = `</div>
  <div id="demo-hint"></div>
  <template id="instructions">
    <span><svg class="icon" viewBox="0 0 24 24"><path d="M3 3l6.5 17 3-7.5 7.5-3Z M13 13l7 7"/></svg>悬停展开</span>
    <span><svg class="icon" viewBox="0 0 24 24"><path d="M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M2 12h20M5 9l-3 3 3 3M19 9l3 3-3 3"/></svg>按住拖动</span>
    <span><svg class="icon" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/></svg>点击黑洞打开面板</span>
  </template>`
const script = 'const tempStore = (' + desktop.toString() + ')(' + JSON.stringify(data) + '); if(!tempStore.persistent)document.getElementById("save-state").textContent="本次预览临时保存";'
function rendererCode(f) {
  if (f === 'erp-native.js') return read('renderer/erp-reader.js')+'\n'+read('scripts/erp-browser.js')
  return read('renderer/'+f).replaceAll('localStorage','tempStore').replaceAll('仅保存在本机','需求数据存于本浏览器，其他内容为临时预览')
}
const html = code
  .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
  .replace(/<title>.*?<\/title>/, '<title>黑洞助理 · 星空工作台</title>')
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_,f) => '<style>'+read('renderer/'+f)+'</style>')
  .replace('</head>', () => '<style>'+style+'</style></head>')
  .replace('<body>', header)
  .replace('仅保存在本机', '需求数据存于本浏览器，其他内容为临时预览')
  .replace('<script src="icons.js">', () => instructions+'<script>'+script+'</script><script src="icons.js">')
  .replace(/<script src="([\w-]+\.js)"><\/script>/g, (_,f) => '<script>'+rendererCode(f)+'</script>')
  .replace(/\.\.\/assets\/([\w-]+\.svg)/g, (_,f) => 'data:image/svg+xml;base64,'+Buffer.from(read('assets/'+f)).toString('base64'))
  .replaceAll('../assets/saturn.webp','data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets/saturn.webp')).toString('base64'))
  .replaceAll('../assets/lens.png','data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../assets/lens.png')).toString('base64'))
if (/<script[^>]*\bsrc=|\.\.\/assets\/|<link rel="stylesheet"/.test(html)) throw Error('预览还有未嵌入的资源或本地持久化调用')
const out = path.join(root, 'dist', 'preview.html')
fs.mkdirSync(path.dirname(out), {recursive:true})
fs.writeFileSync(out, html)
console.log('预览文件已生成', out)
