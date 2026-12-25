// Shortcuts are transparent SVG objects, with a fresh gradient namespace for every instance.
let artCount = 0;
function orbitGlyph(key) {
 const prefix='cosmic'+(++artCount)+'-';
 const paints={
    iris:['#e6e3ff','#ab94ff','#6f50eb','#4634a9'], sapphire:['#c5e3ff','#94adff','#5367ef','#3e43c4'],
    azure:['#d1fcff','#67e6ff','#478af1','#3640b0'], jade:['#c6fff4','#60eccb','#28aab0','#286694'],
    gold:['#fff6c2','#ffdb85','#ff9d5a','#cf5848'], peach:['#fff6f8','#ffccc7','#ff87a0','#d14e88'],
    ice:['#ffffff','#eff6ff','#cdccff','#918cde'], violet:['#f8c7ff','#e398ff','#9c5ee1','#5e33a4'],
    graphite:['#505394','#352c71','#231e59','#171437']
 };
 const col=name=>'url(#'+prefix+name+')';
 const star=(x,y,r,color='#ffde97')=>`<path transform="translate(${x} ${y}) scale(${r/6})" fill="${color}" d="M0-7Q1-1 6.5 0Q1 1 0 7Q-1 1-6.5 0Q-1-1 0-7"/>`
 const body={
  stats:`<g transform="rotate(-10 31 34)">
   <path d="M6 43C3 28 34 1 49 15Q55 20 53 28" stroke="${col('iris')}" stroke-width="2.5"/>
   <rect x="11" y="34" width="10" height="18" rx="4" fill="${col('azure')}"/>
   <rect x="25" y="24" width="10" height="28" rx="4" fill="${col('sapphire')}"/>
   <rect x="39" y="14" width="11" height="38" rx="4" fill="${col('iris')}"/>
   <path d="M7 42C-1 63 49 47 57 28" stroke="${col('ice')}" stroke-width="2.6"/>
   <path d="M10 47Q25 56 52 35" stroke="#9578ff" stroke-width="1"/>
   </g>${star(48,10,7)}${star(19,20,4,'#aeacff')}`,
  webdata:`<g transform="rotate(35 32 33)">
    <rect x="5" y="27" width="54" height="6" rx="2" fill="${col('ice')}"/>
    <g stroke="#8387fa" stroke-width="1.3" fill="${col('azure')}">
     <rect x="2" y="19" width="16" height="23" rx="3"/><rect x="46" y="19" width="16" height="23" rx="3"/>
     <path d="M10 20V41M3 26H17M3 34H17M54 20V41M47 26H61M47 34H61" stroke="#ddffff" stroke-opacity=".72"/>
    </g>
    <rect x="22" y="15" width="20" height="29" rx="6" fill="${col('ice')}"/>
    <path d="M22 23h20v11H22Z" fill="${col('sapphire')}"/>
    <circle cx="32" cy="28.5" r="3" fill="#fff"/>
    <path d="M19 9Q32 28 45 9Z" fill="${col('gold')}"/><path d="M32 4v7" stroke="#fca860" stroke-width="3"/>
    <path d="M26 46Q32 50 38 46M23 52Q32 58 41 52" stroke="${col('azure')}" stroke-width="3.5"/>
  </g>${star(15,11,5,'#83edff')}`,
  snippets:`<g transform="rotate(-9 32 32)">
   <path d="M14 7H37L49 19V51Q49 56 43 56H14Q8 56 8 50V14Q8 7 14 7Z" fill="${col('ice')}" stroke="#8385dc" stroke-width="1"/>
   <path d="M37 7V16Q37 20 42 20H49" fill="${col('iris')}"/>
   <path d="M16 19H25M16 27H32M16 35H25" stroke="#7770ce" stroke-width="3.3"/>
   <path d="M23 52Q30 32 55 21Q55 30 49 36L42 37L46 40Q40 47 28 49Z" fill="${col('violet')}"/>
   <path d="M20 54Q33 39 49 28" stroke="#7553da" stroke-width="2.5"/>
   </g>${star(54,14,5,'#ffc79f')}`,
  links:`<g transform="rotate(-24 32 32)">
    <circle cx="32" cy="32" r="21" fill="${col('jade')}" stroke="#ceedff" stroke-width="1.2"/>
    <ellipse cx="32" cy="32" rx="10.5" ry="21" stroke="#f8ffff" stroke-opacity=".89" stroke-width="2.4"/>
    <path d="M14 22Q32 26 50 22M14 42Q32 38 50 42" stroke="#edffff" stroke-width="2.2"/>
    <path d="M11 26C-30 41 92 41 53 26" stroke="${col('sapphire')}" stroke-width="4.6"/>
    <path d="M11 25C-30 40 92 40 53 25" stroke="#dcffff" stroke-width="1.7"/>
  </g>${star(45,9,5)}${star(54,40,3.5,'#90f0ff')}`,
  memos:`<g transform="rotate(-12 32 32)">
    <rect x="10" y="10" width="42" height="47" rx="7" fill="${col('gold')}"/>
    <rect x="12" y="12" width="40" height="41" rx="5" fill="${col('ice')}"/>
    <rect x="8" y="7" width="43" height="42" rx="6.5" fill="${col('gold')}"/>
    <path d="M18 5V13M29 5V13M40 5V13" stroke="#784f81" stroke-width="4"/>
    <path d="M16 22H34M16 29H28M16 36H24" stroke="#fff9dc" stroke-width="3.1"/>
    <g transform="translate(43 41) rotate(-13)"><circle r="12.8" fill="${col('iris')}"/>
    <path d="M-12-4C-36 8 36 8 12-4" stroke="#fff3c3" stroke-width="2.5"/></g>
  </g>${star(55,18,4.8,'#ffca6d')}`,
  translate:`<g transform="rotate(-11 24 24)">
    <path d="M11 8H32Q39 8 39 15V34Q39 41 32 41H20L11 48V41Q4 41 4 34V15Q4 8 11 8" fill="${col('iris')}"/>
    <path d="M21 15V18M12 20H30M26 20Q24 30 13 34M16 23Q19 30 29 33" stroke="white" stroke-width="3.2"/>
  </g>
  <g transform="rotate(9 44 40)">
   <path d="M34 23H53Q60 23 60 30V47Q60 54 53 54V60L44 54H34Q27 54 27 47V30Q27 23 34 23Z" fill="${col('ice')}" stroke="#969bef" stroke-width=".9"/>
   <path d="M36 47L43 30H44L51 47M38 42H49" stroke="#6050c7" stroke-width="3.8"/>
  </g>${star(49,13,6,'#ffb3dd')}${star(19,53,3.5,'#85c8ff')}`,
  hide:`<path d="M5 44L13 26H51L59 44V51Q59 55 53 55H11Q5 55 5 51Z" fill="${col('sapphire')}"/>
  <path d="M12 42L17 30H47L52 42Z" fill="${col('graphite')}"/>
  <path d="M32 7V36M21 25L32 36L43 25" stroke="${col('ice')}" stroke-width="6"/>${star(49,11,5)}`,
  levels:`<path d="M10 40L4 56L18 53L25 61L31 43M54 40L60 56L46 53L39 61L33 43" fill="${col('sapphire')}"/>
   <path d="M32 3L54 15V40L32 53L10 40V15Z" fill="${col('iris')}" stroke="#efddff" stroke-width="2"/>
   <path d="M32 10L48 19V36L32 46L16 36V19Z" fill="${col('graphite')}" stroke="#d0bdfd"/>${star(32,28,13)}${star(53,11,5,'#ffedc2')}`
 }[key]||'';
 const defs=Object.entries(paints).filter(([k])=>body.includes(col(k))).map(([name,ramp])=>`<linearGradient id="${prefix+name}" x1="25%" y1="0" x2="69%" y2="100%">${ramp.map((cl,i)=>`<stop offset="${i/3}" stop-color="${cl}"/>`).join('')}</linearGradient>`).join('')
 return `<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
}
function vortex(){
 const id='lens'+(++artCount)
 const body=`<svg aria-hidden="true" viewBox="0 0 120 98" class="vortex" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="@rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#62deff"/><stop offset=".3" stop-color="#8795ff"/><stop offset=".55" stop-color="#e9d2ff"/><stop offset=".8" stop-color="#955bff"/><stop offset="1" stop-color="#f3afec"/></linearGradient>
   <linearGradient id="@disk"><stop stop-color="#53a1ff" stop-opacity=".1"/><stop offset=".12" stop-color="#75d4ff"/><stop offset=".33" stop-color="#dee3ff"/><stop offset=".58" stop-color="#ffedfb"/><stop offset=".80" stop-color="#ffb5ee"/><stop offset=".94" stop-color="#ac77ff"/><stop offset="1" stop-color="#8155ff" stop-opacity=".1"/></linearGradient>
   <radialGradient id="@radiance"><stop offset="0" stop-color="#120427"/><stop offset=".42" stop-color="#6a4efe" stop-opacity=".92"/><stop offset=".52" stop-color="#9c7eff" stop-opacity=".6"/><stop offset=".72" stop-color="#7e5af8" stop-opacity=".24"/><stop offset="1" stop-color="#786fff" stop-opacity="0"/></radialGradient>
   <radialGradient id="@body" cx=".6" cy=".6" r=".59"><stop offset=".57" stop-color="#030312"/><stop offset=".78" stop-color="#100b27"/><stop offset=".92" stop-color="#40337e"/><stop offset="1" stop-color="#f9dbff"/></radialGradient>
   <filter id="@blur" x="-60%" y="-250%" width="220%" height="600%"><feGaussianBlur stdDeviation="3.3"/></filter>
  </defs>
  <g transform="translate(60 49)">
  <circle class="halo" r="49" fill="url(#@radiance)"/>
  <g transform="rotate(-18)">
   <ellipse rx="56" ry="8.5" stroke="url(#@rim)" stroke-width="2.7" opacity=".64"/>
   <g class="photon"><circle r="27" stroke="url(#@rim)" stroke-width="5" stroke-dasharray="73 9 50 7 19 12"/><circle r="31.2" stroke="url(#@rim)" opacity=".86" stroke-dasharray="45 26 22 8 36 59"/></g>
   <circle r="25.4" fill="url(#@body)" stroke="url(#@disk)" stroke-width="1.5"/>
   <circle r="22.9" stroke="url(#@rim)" stroke-width=".74"/>
   <path d="M-56 0C-29 -2 -31 -28 0 -28S31 -2 56 0" stroke="url(#@disk)" stroke-width="2.4"/>
   <path d="M-57 1C-30 8 -28 28 0 28S30 8 57 1" stroke="url(#@disk)" stroke-width="1.35" opacity=".91"/>
   <g class="disk"><path d="M-56 0Q-48 11 0 9T56 0" stroke="url(#@disk)" stroke-width="11" filter="url(#@blur)"/>
    <path d="M-59 0 Q-55 -3 -46 -4 Q-57 -.5 -45 2 Q0 7 45 2 Q57 -.5 46 -4 Q58 -3 59 0 Q54 10 0 11 Q-54 10 -59 0" fill="url(#@disk)"/>
    <path d="M-55 -1C-55 13 55 13 55 -1" stroke="#fff" stroke-width="1.2"/>
    <path d="M-56 1C-51 17 53 16 56 0" stroke="url(#@disk)" stroke-width=".9"/>
   </g>
   <g transform="scale(1 .22)"><g class="photon fast"><circle cx="51" r="2.4" fill="#ffdcfb"/><circle r="50" stroke="#fff" stroke-dasharray="11 303" stroke-width="1.5"/></g></g>
  </g>
  <g class="stardust"><path fill="#fff3d5" d="M31-37Q32-31 36-31Q32-30 31-25Q30-30 26-31Q30-31 31-37"/><path fill="#92caff" d="M-31 25Q-30 30-26 30Q-30 31-31 35Q-32 31-36 30Q-32 30-31 25"/><circle cx="-33" cy="-18" r="1.45" fill="#c9d9ff"/><circle cx="38" cy="12" r="1.3" fill="#ffcff6"/></g>
  </g></svg>`
 return body.replaceAll('@',id);
}
