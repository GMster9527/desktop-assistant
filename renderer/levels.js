// Monthly ranks are calculated from the same unfiltered score as the main card.
const ranks=['星尘','微光','流星','新月','星环','行星','恒星','星团','星云','银河','类星体','黑洞'];
const gates=[0,10,20,30,40,50,60,70,80,90,100,120];
let rankStatus=null;
const shownDecimal=v=>Number(v.toFixed(4)).toString();
function rankBadge(i,small=false){
 const tier=Math.floor(i/3),g='badge'+(++artCount),[a,b,c]=[
  ['#aafaff','#569fea','#324dab'],['#abf8ff','#28d6cf','#157e9e'],['#f3d8ff','#b381ff','#5244cf'],['#fff3ae','#ffa45e','#c45176']
 ][tier];
 return `<svg class="rank-emblem" viewBox="0 0 86 70" aria-hidden="true" fill="none" stroke-linejoin="round">
  <defs><linearGradient id="${g}" x2=".33" y2="1"><stop stop-color="${a}"/><stop offset=".56" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
  <linearGradient id="${g}s" x2=".2" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
  <g fill="url(#${g})">
   <path d="M2 22L25 30L28 43L8 34ZM7 38L28 46L32 54L14 48ZM84 22L61 30L58 43L78 34ZM79 38L58 46L54 54L72 48Z"/>
   <path d="M43 3L70 19L66 47L43 65L20 47L16 19Z" stroke="${a}" stroke-width="1.3"/>
  </g>
  <path d="M43 10L64 22L61 44L43 58L25 44L22 22Z" fill="#191b48" stroke="${a}" stroke-width="1.1"/>
  <path d="M43 15L47.5 27L58 31L47 35.5L43 47L38.5 35.5L28 31L39 27Z" fill="url(#${g}s)"/>
  <path d="M43 15V31H28L39 27ZM43 47V31H58L47 35.5Z" fill="${b}"/>
  ${Array.from({length:i%3+1},(_,k)=>`<circle cx="${43+(k-i%3/2)*6}" cy="49" r="1.7" fill="${a}"/>`).join('')}
  </svg>`;
}
function rankUpdate(score,target,percent){
 const i=gates.findLastIndex(t=>percent+1e-10>=t);
 const next=gates[i+1], gap=next===undefined?0:next*target/100-score;
 const p=next===undefined?100:Math.min(100,Math.max(0,(percent-gates[i])/(next-gates[i])*100));
 const gapText=next===undefined?'已达到最高等级':'距 Lv.'+(i+2)+' 还差 '+(gap>0 && Number(shownDecimal(gap))===0?'<0.0001':shownDecimal(gap))+' 分';
 if(rankStatus?.index!==i){
   $('#honor-icon').innerHTML=rankBadge(i);
   $('#honor-title').textContent='Lv.'+(i+1)+'  '+ranks[i];
 }
 const up=rankStatus && rankStatus.index<i && rankStatus.month===selectedMonth && rankStatus.target===target;
 rankStatus={score,target,percent,index:i,p,gapText,month:selectedMonth};
 $('#honor-track').style.setProperty('--fill',p+'%');
 $('#honor-note').textContent=gapText;
 $('#honor').title=monthTitle(selectedMonth)+' · 查看全部等级';
 $('#honor').setAttribute('aria-label','查看等级明细，'+$('#honor-title').textContent+'，'+gapText);
 $('#month-bar').style.setProperty('--fill',Math.min(percent,100)+'%');
 if(up && !calm.matches && current==='stats'){
   $('#honor-icon').animate([{transform:'scale(.9)'},{transform:'scale(1.24)',filter:'drop-shadow(0 0 12px #af8eff)'},{transform:'scale(1)'}],{duration:590});
   toast('等级提升至 Lv.'+(i+1)+' · '+ranks[i])
 }
 if(current==='levels') renderRanks();
}
function renderRanks(){
 const {score,target,index,p,gapText}=rankStatus;
 $('#levels').innerHTML=`<div class="level-banner">
    <span class="big-badge">${rankBadge(index)}</span>
    <div class="level-summary">
     <span>${monthTitle(selectedMonth)} · 月度等级</span>
     <h2>Lv.${index+1}　${ranks[index]}</h2>
     <div class="level-track" style="--fill:${p}%"><i></i></div>
     <div class="rank-meta"><b>${fmt(score)} / ${target} 分</b><span>${esc(gapText)}</span></div>
    </div>
    <button type="button" class="btn" id="level-back">需求统计 ${icon('right')}</button>
   </div>
   <div class="level-heading"><h2>等级明细</h2><span>每月独立计算，按目标达成率升级</span></div>
   <div class="tiers">${['启程','巡航','深空','星际'].map((label,tier)=>`
    <div class="tier">
     <div class="tier-top">${rankBadge(tier*3)}<h3>${label}</h3><small>Lv.${tier*3+1} – ${tier*3+3}</small></div>
     ${ranks.slice(tier*3,tier*3+3).map((name,j)=>{
       const k=tier*3+j,need=target*gates[k]/100;
       return `<div class="rank-line ${k===index?'active':k>index?'locked':'earned'}">
         <span class="lv">Lv.${k+1}</span><b>${name}</b>
         <span>${gates[k]}%</span><span>${shownDecimal(need)} 分</span>
         <em>${k===index?'当前':k>index?'未达到':icon('checkCircle')}</em>
       </div>`
     }).join('')}
    </div>`).join('')}</div>
   <p class="rank-explain">各级显示最低达成率和对应分数。更改当月目标后，升级所需分数同步调整。超过目标的分数继续累计，切换月份可查看该月等级。</p>`;
 $('#level-back').onclick=()=>switchTab('stats');
}
