// 七种进度卡共用月份、统计数据和计分规则，唯一偏好是当前样式。
const journeys = [
  {id:'saturn',name:'星环之旅',left:'#252454',edge:'#1d1c43',win:'目标达成',color:'#fff0b6',width:1.9,node:'#444485',pin:`<circle class="locator" r="13" fill="#ffe89d" opacity=".4"/><circle r="7" fill="white" stroke="#ffc78f" stroke-width="1.3"/><circle r="4.5" fill="#ffb665"/><circle cx="-1" cy="-1.5" r="1.8" fill="#fffed3"/>`},
  {id:'peak', name:'日出登峰', left:'#262984', edge:'#3336a8', win:'已登顶', color:'#ffce57', node:'#7471dd', pin:`<circle class="locator" r="14" fill="#fff095" opacity=".42"/><circle r="8.6" fill="#fff" stroke="#764d36" stroke-opacity=".22"/><circle r="5.5" fill="#ffae23"/><circle cx="-1.5" cy="-1.6" r="1.5" fill="#fff5bc"/>`},
  {id:'space', name:'星际漫游', left:'#28215a', edge:'#111438', win:'已抵达', color:'#82eeff', node:'#6360b2', pin:`
    <g stroke="#280f61" stroke-width="1.3" stroke-linejoin="round">
      <path d="M-13-4Q-25-5-30 0Q-23 5-13 4Z" fill="#ff934a" stroke="none" class="flame"/>
      <path d="M-13-2Q-19-2-25 0Q-18 2-13 2Z" fill="#fff48b" stroke="none"/>
      <path d="M-7-5Q-14-6-13-14Q-4-14 1-6V6Q-4 14-13 14Q-14 6-7 5Z" fill="#ff6b58"/>
      <path d="M-12-5H-16V5H-12" fill="#88a4fb"/>
      <path d="M-12-6Q6-13 19 0Q6 13-12 6Z" fill="white"/>
      <path d="M9-6Q14-5 19 0Q14 5 9 6Q11 0 9-6" fill="#ff8067"/>
      <circle r="4.4" fill="#49c2ff"/><circle r="1.25" cx="-1" cy="-1" fill="white" stroke="none"/>
    </g>`},
  {id:'sea', name:'灯塔航线', left:'#054356', edge:'#075c70', win:'已靠岸', color:'#ffe784', node:'#086680', pin:`
    <g stroke="#163858" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-1 0V-31M-2-32L-12-29L-2-27Z" fill="#f94739"/>
      <path d="M-4-25Q-12-13-16-8H-4Z" fill="#ff9861"/>
      <path d="M1-30Q14-22 15-8H1Z" fill="#fffbed"/>
      <path d="M-19-5H19L12 2H-11Z" fill="#fff9ee"/>
      <path d="M-15-2H15L12 2H-11Z" fill="#ef5638" stroke="none"/>
      <path d="M-20 4Q-15 6-10 4Q-5 2 0 4Q5 6 11 4T20 4" stroke="#fff" stroke-width="2"/>
    </g>`},
  {id:'train', name:'樱花列车', left:'#6d244a', edge:'#94395d', win:'已到站', color:'#ffe08c', node:'#a3406f', pin:`
    <g stroke="#54273a" stroke-width="1.5" stroke-linejoin="round">
      <path d="M-8-21l8-6 8 6M-13-21H13"/>
      <circle cx="-14" cy="-1" r="3.2" fill="#56415a"/><circle cx="15" cy="-1" r="3.2" fill="#56415a"/>
      <path d="M-24-3V-15Q-24-20-18-20H14Q20-20 22-15L25-6V-3Z" fill="#ffefc6"/>
      <path d="M-24-8H24L25-3H-24Z" fill="#e53d37"/>
      <path d="M-19-16H-12V-11H-19ZM-8-16H-1V-11H-8ZM3-16H10V-11H3ZM15-16H21L23-11H15Z" fill="#446d79"/>
      <circle cx="21" cy="-6" r="1.8" fill="#fff7a3" stroke="none"/>
    </g>`},
  {id:'dial', name:'极光仪表', left:'#071623', edge:'#071d2d', win:'已满格', color:'url(#au-lime)', width:12, pin:`<circle class="locator" r="13" fill="#7afae6" opacity=".4"/><circle r="7" fill="#fff"/><circle r="4" fill="#102c39"/>`},
  {id:'paper', name:'猫咪手账', left:'#ffebbc', edge:'#fff3d9', win:'已集齐', color:'url(#pa-bar)', width:20, pin:`<use href="#pa-star" transform="scale(1.24)"/>`}
];
function journeyRoute(theme) {
  const art = artByKey[theme.id];
  const template = document.createElement('template');
  template.innerHTML = '<svg>' + art + '</svg>';
  const d = template.content.querySelector('#route').getAttribute('d');
  return {art, d};
}
function journeyPin(route,length,distance,theme) {
  const p=route.getPointAtLength(distance);
  let angle=0;
  if (theme.id==='space'){
    const p0=route.getPointAtLength(Math.max(0,distance-1));
    const p1=route.getPointAtLength(Math.min(length,distance+1));
    angle=Math.atan2(p1.y-p0.y,p1.x-p0.x)*180/Math.PI;
  }
  return `translate(${p.x} ${p.y}) rotate(${angle})`;
}
function journeyLine(theme, d){
  return `<path id="route-fill" d="${d}" stroke="${theme.color}" stroke-width="${theme.width||3.2}" fill="none" stroke-linecap="round"/>`;
}
function journeyNode(theme,t,p,ratio){
  if(theme.id==='dial') return '';
  const paper=theme.id==='paper';
  const fill=ratio>=t?(paper?'#fff8cb':theme.color):(paper?'#d6b386':theme.node);
  return `<circle cx="${p.x}" cy="${p.y}" r="${paper?3:4}" stroke="${paper?'#774119':'#fff'}" stroke-width="${paper?1.25:1.9}" fill="${fill}"/>`;
}
function journeyNodes(theme,route,length,ratio){
  return [0,.25,.5,.75,1].map(t=>journeyNode(theme,t,route.getPointAtLength(length*t),ratio)).join('');
}
// 每张缩略图都基于所选月份，独立的 SVG 图片避免不同主题的渐变和 ID 相互影响。
function journeyPreview(theme,ratio) {
  const {art,d}=journeyRoute(theme);
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',d);
  const length=path.getTotalLength(),distance=length*ratio;
  const line=ratio?journeyLine(theme,d).replace('/>',` stroke-dasharray="${distance} ${length+1}"/>`):'';
  const percentage=meterValue(ratio);
  const fontSize=Math.min(31,Math.floor(172/percentage.length));
  const pic=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 538 190" width="538" height="190" fill="none">
    ${art.replace('>0%</text>', '>'+esc(percentage)+'</text>').replace('font-size="31"', 'font-size="'+fontSize+'"')}
    ${line}${journeyNodes(theme,path,length,ratio)}
    <g transform="${journeyPin(path,length,distance,theme)}">${theme.pin}</g></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(pic);
}
function meterValue(ratio){
  if (ratio>=1) return $('#completion').textContent;
  return Math.min(99.9,Math.round(ratio*1000)/10)+'%';
}
function createProgressCard(){
  const svg=$('#hike'),card=$('.climb');
  let theme,route,trail,dot,marker,length=0,frame=0,progress=0,aim=0,month='',previous=null;
  function selectScene(id){
    cancelAnimationFrame(frame);
    theme=journeys.find(item=>item.id===id)||journeys[0];
    const {art,d}=journeyRoute(theme);
    card.dataset.scene=theme.id;
    card.style.setProperty('--scene-left',theme.left);
    card.style.setProperty('--scene-edge',theme.edge);
    $('#win-label').textContent=theme.win;
    $('#style-trigger').title='更换卡片样式 · '+theme.name;
    svg.setAttribute('preserveAspectRatio',theme.id==='dial'?'xMidYMid meet':'none');
    svg.innerHTML=art+journeyLine(theme,d)+`<g id="milestones"></g><g id="climber">${theme.pin}</g><g id="summit-burst"></g>`;
    route=$('#route'); trail=$('#route-fill'); dot=$('#climber'); marker=$('#milestones');
    length=0; progress=0; previous=null; month='';
    run();
  }
  function progressAt(value){
    progress=value;
    const d=length*value;
    dot.setAttribute('transform',journeyPin(route,length,d,theme));
    trail.setAttribute('stroke-dasharray',`${d} ${length+1}`);
    trail.style.opacity=value>0?'1':'0';
    if(theme.id==='dial') {
      const label=$('#meter-label');
      label.textContent=meterValue(value);
      label.setAttribute('font-size',Math.min(31,Math.floor(172/label.textContent.length)));
    }
    const paper=theme.id==='paper';
    for(const [i,c] of [...marker.children].entries()){
      c.setAttribute('fill',value>=i/4?(paper?'#fff8cb':theme.color):(paper?'#d6b386':theme.node));
    }
  }
  function openGallery() {
    openModal('选择卡片样式',`<div class="scene-note">${monthTitle(selectedMonth)} · 当前进度 ${esc($('#completion').textContent)}</div>
      <div class="theme-grid">${journeys.map(item=>`<button type="button" class="theme-tile" data-art="${item.id}" aria-pressed="${item.id===theme.id}" aria-label="${item.name}">
        <img alt="" draggable="false" width="538" height="190" src="${journeyPreview(item,aim)}" style="background:${item.edge}">
        <span class="theme-name">${item.name}<span class="chosen">${icon('checkCircle')}当前样式</span><span class="choose-now">使用${icon('right')}</span></span></button>`).join('')}</div>`,null);
    $('.theme-grid').onclick=e=>{
      const id=e.target.closest('button')?.dataset.art;
      if(!id) return;
      closeModal();
      if(theme.id!==id) writeData('stats.scene',id);
      selectScene(id);
    };
  }
  $('#style-trigger').onclick=openGallery;
  selectScene(readData('stats.scene'));

  function run(){
    cancelAnimationFrame(frame);
    if(!svg.getClientRects().length) return;
    if(!length) {
      length=route.getTotalLength();
      marker.innerHTML=journeyNodes(theme,route,length,progress);
    }
    if(month!==selectedMonth){progress=0;month=selectedMonth;previous=null;}
    const celebrate=aim===1 && previous!==1;
    previous=aim;
    const start=performance.now(), from=progress, duration=Math.max(380,1120*Math.abs(from-aim)**.45);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick=now=>{
      const t=reduced || from===aim ? 1:Math.min(1,Math.max(0,(now-start)/duration));
      progressAt(t===1?aim:from+(aim-from)*(1-(1-t)**3));
      if(t<1) frame=requestAnimationFrame(tick);
      else if(celebrate && !reduced){
        const burst=$('#summit-burst'), end=route.getPointAtLength(length);
        burst.innerHTML=Array.from({length:18},(_,i)=>`<circle cx="${end.x}" cy="${end.y}" r="${i%3+1}" fill="${['#ffd04f','#fff7e7','#ffad84'][i%3]}"/>`).join('');
        [...burst.children].forEach((c,i)=>{
          const a=i*Math.PI/9, dist=i%2 ? 58:38;
          c.animate([{transform:'translate(0px,0px)',opacity:1},{transform:`translate(${dist*Math.cos(a)}px,${dist*Math.sin(a)}px)`,opacity:0}],
            {duration:710,fill:'forwards',easing:'ease-out'}).onfinish=()=>c.remove();
        });
      }
    };
    tick(start);
  }
  const watch=new MutationObserver(()=>run());
  for (const el of [$('#panel'),$('#view-stats')]) watch.observe(el,{attributes:true,attributeFilter:['hidden']});
  return (fraction)=>{
    const next=Math.min(1,Math.max(0,fraction));
    $('.peak-badge').hidden=next<1;
    if(next===aim && month===selectedMonth) {
      if(theme.id==='dial' && progress===aim) progressAt(aim);
      return;
    }
    aim=next;
    run();
  };
}
