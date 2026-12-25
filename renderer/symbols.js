// Six isolated illustrated shortcuts. Shared palette and lighting, no tile behind the artwork.
const orbitGlyph = (() => {
  const paints = {
    violet: ['#bcadff','#8969ff','#4c30cc'], indigo:['#879aff','#5656ed','#3025a6'],
    blue: ['#89e2ff','#419eff','#2660d8'], aqua:['#89fff1','#2bcece','#0087a9'],
    lilac: ['#fff','#e5e3ff','#ada7ed'], paper:['#fff','#f8fbff','#c2d6fb'],
    ink: ['#505779','#363d64','#191f3e'], steel:['#d0ddf6','#9facce','#667397'],
    honey:['#ffea91','#ffbb45','#f3872d'], orange: ['#ffb355','#ff8135','#d95628'],
    rose: ['#ff9eb7','#fc5e8c','#be2a65']
  };
  return key => {
    const names = new Set();
    const fill = n => { names.add(n); return `url(#p-${key}-${n})`; };
    let body;
    switch (key) {
      case 'translate':
        body = `<g transform="rotate(-8 21 24)">
          <rect x="5" y="8" width="36" height="39" rx="9" fill="${fill('indigo')}"/>
          <rect x="5" y="6" width="36" height="38" rx="9" fill="${fill('violet')}"/>
          <path d="M9 13Q11 7.8 17 7.8H30" stroke="#fffa" stroke-width="1.3" fill="none"/>
          <path d="M22 14v4m-10 1h20m-5 1q-2.8 10.9-14.2 15m4-12q3 7 12 11" stroke="white" stroke-width="3.25" fill="none"/>
        </g><g transform="rotate(8 43 39)">
          <rect x="26" y="24" width="33" height="34" rx="8" fill="#9098c9"/>
          <rect x="26" y="22" width="33" height="34" rx="8" fill="${fill('paper')}" stroke="#cdd6fb" stroke-width=".9"/>
          <path d="M34 48l7.2-18h2.2L51 48m-13.5-6h10" stroke="${fill('indigo')}" stroke-width="3.6" fill="none"/>
        </g>`;
        break;
      case 'stats':
        body = `<g transform="rotate(-6 32 35)">
          ${[['aqua',6,29],['blue',24,18],['indigo',42,6]].map(([n,x,y])=>`<g transform="translate(${x} ${y})">
            <rect x="1" y="2" rx="5.5" width="14" height="${54-y}" fill="${fill(n)}"/>
            <rect width="14" height="${54-y}" rx="5.5" fill="${fill(n)}"/>
            <path d="M2.2 7Q2.2 2 6.3 2H10" fill="none" stroke="#ffffff85" stroke-width="1.5"/>
            <path d="M12 5V${48-y}" stroke="#24329133" stroke-width="1.3"/>
          </g>`).join('')}
        </g>`;
        break;
      case 'snippets':
        body = `<g transform="rotate(9 34 26)">
          <rect x="17" y="6" width="37" height="46" rx="7" fill="${fill('indigo')}"/>
          <rect x="17" y="4" width="37" height="44" rx="7" fill="${fill('violet')}"/>
        </g><g transform="rotate(-9 28 35)">
          <rect x="9" y="14" width="38" height="45" rx="6.5" fill="#a592d3"/>
          <rect x="9" y="12" width="38" height="45" rx="6.5" fill="${fill('lilac')}" stroke="#c1b3f4" stroke-width=".9"/>
          <path fill="${fill('violet')}" d="M16 31v-5q0-5 6-6v2.5q-3 .5-3 3h3.5v5.5zm10 0v-5q0-5 6-6v2.5q-3 .5-3 3h3.5v5.5z"/>
          <path d="M17 39h21M17 46h14" fill="none" stroke="${fill('indigo')}" stroke-width="3.4"/>
        </g>`;
        break;
      case 'links':
        body = `<g transform="rotate(39 32 32)" fill="none" stroke-width="9.5">
          <path d="M43 26v-8a11 11 0 0 0-22 0v9q0 11 11 11" stroke="#1362b8" transform="translate(1.6 1.5)"/>
          <path d="M21 38v8a11 11 0 0 0 22 0v-9q0-11-11-11" stroke="#087e99" transform="translate(1.6 1.5)"/>
          <path d="M43 26v-8a11 11 0 0 0-22 0v9q0 11 11 11" stroke="${fill('blue')}"/>
          <path d="M21 38v8a11 11 0 0 0 22 0v-9q0-11-11-11" stroke="${fill('aqua')}"/>
          <path d="M19 18q0-12 12-13M19 40v8" stroke="#ffffff99" stroke-width="1.75"/>
        </g>`;
        break;
      case 'memos':
        body = `<g transform="rotate(-10 32 32)">
          <rect x="10" y="9" width="44" height="49" rx="8" fill="${fill('orange')}"/>
          <rect x="11" y="13" width="42" height="42" rx="6" fill="${fill('paper')}"/>
          <rect x="9" y="7" width="44" height="44" rx="7" fill="${fill('honey')}"/>
          <path d="M11 19V14q0-5 6-5h26" stroke="#fff6c7" stroke-width="1.6" fill="none"/>
          <path d="M21 5v8m10-8v8m10-8v8" stroke="${fill('ink')}" stroke-width="4"/>
          <path d="M18 24h25m-25 8h16m-16 8h10" stroke="#fffdf3" stroke-width="3.6"/>
          <path d="M34 51l2-8 18-18q2-2 4 0l2 2q2 2 0 4L42 49Z" fill="${fill('ink')}"/>
          <path d="M36 43l6 6-8 2Z" fill="#ffede4"/>
        </g>`;
        break;
      case 'hide':
        body = `<path d="M5 43l6-17q1-3 6-3h30q4 0 6 4l6 16v7q0 6-6 6H11q-6 0-6-6Z" fill="${fill('steel')}"/>
          <path d="M11 42l5-13h32l5 13-21 9Z" fill="${fill('ink')}"/>
          <path d="M5 43q0-3 3-3h12q3 0 4 3l2 3h12l2-3q1-3 4-3h12q3 0 3 3v7q0 6-6 6H11q-6 0-6-6Z" fill="${fill('paper')}" stroke="#a4b3d6" stroke-width="1.2"/>
          <path d="M32 9v24m-10-9 10 10 10-10" stroke="#ffffff" stroke-width="11" fill="none"/>
          <path d="M32 9v24m-10-9 10 10 10-10" stroke="${fill('indigo')}" stroke-width="7" fill="none"/>`;
        break;
    }
    const defs = [...names].map(n=>`<linearGradient id="p-${key}-${n}" x2="35%" y2="100%">${paints[n].map((color,j)=>`<stop offset="${j*.5}" stop-color="${color}"/>`).join('')}</linearGradient>`).join('');
    return `<svg viewBox="0 0 64 64" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
  };
})();

