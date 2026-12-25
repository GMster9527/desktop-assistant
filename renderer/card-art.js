// 每幅插画都使用 538 × 190 的坐标系。路径 #route 用于进度动画和缩略图。
// 只在这里放随应用发布的静态 SVG，不要插入用户录入的内容。
const artByKey = {
  saturn:`<image width="538" height="190" href="../assets/saturn.webp"/>
  <g class="shimmer" fill="#fff"><path d="M124 87Q125 96 133 97Q125 98 124 107Q123 98 115 97Q123 96 124 87"/><circle cx="216" cy="28" r="1.4"/><circle cx="364" cy="10" r=".95"/></g>
  <g class="meteor"><path d="M223 7L166 33" stroke="url(#starfall)" stroke-width="1.7"/><circle cx="166" cy="33" r="1.1" fill="white"/></g>
  <defs><linearGradient id="starfall"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs>
  <path id="route" d="M72 141C151 170 220 179 292 173S428 151 492 83" fill="none" stroke="#b5bbff" stroke-opacity=".68" stroke-width="1.1" stroke-dasharray="3 5"/>
  <path d="M492 70Q494 81 505 83Q494 85 492 96Q490 85 479 83Q490 81 492 70" fill="#fff6cc" opacity=".8"/>`,

  peak: `
    <defs>
      <linearGradient id="horizon" x2=".26" y2="1">
        <stop stop-color="#474bca"/>
        <stop offset=".37" stop-color="#746ee8"/>
        <stop offset=".78" stop-color="#ffb89c"/>
        <stop offset="1" stop-color="#ffd996"/>
      </linearGradient>
      <linearGradient id="shade">
        <stop stop-color="#3336a8"/>
        <stop offset=".24" stop-color="#373bb750"/>
        <stop offset=".6" stop-color="#4643bd00"/>
      </linearGradient>
      <linearGradient id="face" x1=".4" x2=".55" y2="1">
        <stop stop-color="#8988f1"/>
        <stop offset="1" stop-color="#3a43b7"/>
      </linearGradient>
      <linearGradient id="rock" x1=".3" x2=".7" y2=".7">
        <stop stop-color="#424bbf"/>
        <stop offset="1" stop-color="#262c8e"/>
      </linearGradient>
      <linearGradient id="snow" x1=".65" x2=".48" y2="1">
        <stop stop-color="#fff8de"/>
        <stop offset=".48" stop-color="#ffe2dc"/>
        <stop offset="1" stop-color="#bebdfa"/>
      </linearGradient>
      <linearGradient id="daylight" x2="0" y2="1">
        <stop stop-color="#fffce5"/>
        <stop offset="1" stop-color="#ffc786"/>
      </linearGradient>
      <radialGradient id="sunlight">
        <stop stop-color="#ffdb97"/>
        <stop offset=".43" stop-color="#ffab816b"/>
        <stop offset="1" stop-color="#ffc57900"/>
      </radialGradient>
      <linearGradient id="flag-fill" x2=".2" y2="1">
        <stop stop-color="#ffea72"/>
        <stop offset=".5" stop-color="#ffbb34"/>
        <stop offset="1" stop-color="#ff823e"/>
      </linearGradient>
      <path id="twinkle" d="M0 -4 Q.45 -.5 3.4 0Q.45 .6 0 4Q-.5 .6 -3.4 0Q-.5 -.5 0 -4Z" fill="#fff"/>
      <path id="pine" d="M0 0L-4 10H-2L-6 17H-3L-8 26H8L3 17H6L2 10H4Z"/>
    </defs>
    <path fill="url(#horizon)" d="M0 0H538V190H0Z"/>
    <circle cx="404" cy="92" r="118" fill="url(#sunlight)"/>
    <circle cx="404" cy="92" r="40" fill="url(#daylight)"/>
    <g stroke="#fff" stroke-opacity=".15">
      <circle cx="404" cy="92" r="49"/>
      <circle cx="404" cy="92" r="62"/>
    </g>
    <g fill="#fff5ef" opacity=".6">
      <path d="M395 80h125l-7-2h-26q-10-8-25-5q-22-7-38 3h-17Z"/>
      <path d="M96 95h134l-9-2h-20q-11-13-24-7q-12-18-38-2q-18-2-24 7h-10Z" opacity=".4"/>
      <path d="M218 76h43l-11-2h-21zM420 69h58l-31-2Z"/>
    </g>
    <g opacity=".95">
      <use href="#twinkle" x="114" y="46"/>
      <use href="#twinkle" x="252" y="32"/>
      <use href="#twinkle" x="483" y="27"/>
      <use href="#twinkle" x="190" y="68"/>
      <use href="#twinkle" x="303" y="64"/>
      <path fill="white" d="M153 31h2v2h-2zm43 8h2v2h-2zm19-22h2v2h-2zm68 30h2v2h-2zm42-23h2v2h-2zm103 16h2v2h-2zm74 16h2v2h-2zm-374 5h2v2h-2z"/>
    </g>
    <path d="M54 149L114 97L137 111L170 103L203 119L252 89L288 110L329 113L404 94L423 107L457 77L478 96L506 81L538 86V190H0Z" fill="#9b87da"/>
    <path d="M410 118L456 77L464 94L476 103L490 96L507 81L494 101L525 86L538 95V190H410Z" fill="#7672d6"/>
    <path d="M0 117L78 101L140 128L168 120L205 142L291 142L459 130L510 103L538 114V190H0Z" fill="#5659cf"/>
    <path d="M52 190L130 155L150 151L193 124L218 117L246 105L277 89L295 85L325 61L336 60L357 43L373 51L385 66L420 80L442 103L465 115L500 154L538 163V190Z" fill="url(#face)"/>
    <path d="M357 43L348 86L359 91L345 113L371 122L384 156L410 188L497 190L538 165L489 140L468 115L442 101L420 80L383 65L372 50Z" fill="url(#rock)"/>
    <path d="M357 43L336 60L325 61L295 85L279 89L262 101L307 84L322 75L314 88L332 76L328 89L348 73L356 62L367 71L362 55L378 67L388 69L413 85L401 78L424 89L442 101L420 80L385 66L373 51Z" fill="url(#snow)"/>
    <path d="M370 74L391 86L394 96L408 101L419 115L431 118L453 143L410 120Z" fill="#6966d7"/>
    <path d="M122 162L173 144L198 144L249 116L290 103L310 89L277 122L243 130L222 144L167 164Z" fill="#a9acff" opacity=".36"/>
    <path d="M0 148L107 168L143 165L187 176L229 164L263 161L306 147L338 150L366 159L408 143L458 141L497 126L538 126V190H0Z" fill="#353cac"/>
    <path d="M0 182L68 175L167 183L204 175L251 177L303 163L393 170L446 148L484 147L538 113V190H0Z" fill="#232775"/>
    <g fill="#222973">
      <use href="#pine" transform="translate(489 125) scale(.69)"/>
      <use href="#pine" transform="translate(506 109) scale(1.1)"/>
      <use href="#pine" transform="translate(518 93) scale(1.6)"/>
      <use href="#pine" transform="translate(470 134) scale(.62)"/>
      <use href="#pine" transform="translate(455 135) scale(.51)"/>
    </g>
    <path fill="url(#shade)" d="M0 0H538V190H0Z"/>
    <path d="M357 44V12" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    <path id="flag" d="M358 14C371 9 377 20 392 15L387 23L392 31C379 35 367 25 358 30Z" fill="url(#flag-fill)"/>
    <g stroke-linecap="round" stroke-linejoin="round">
      <path id="route" d="M96 166C135 155 173 161 191 151S170 137 198 129S292 123 280 112S232 103 275 94S346 90 328 77S344 65 357 44" stroke="#f5f5ff" stroke-opacity=".86" stroke-dasharray="2 6" stroke-width="2.7"/>
    </g>
  `,

  space: `
    <defs>
      <linearGradient id="sp-sky" x1=".17" y1="1" x2=".69" y2="0">
        <stop stop-color="#151a49"/>
        <stop offset=".42" stop-color="#1b2360"/>
        <stop offset=".77" stop-color="#19194e"/>
        <stop offset="1" stop-color="#0d1133"/>
      </linearGradient>
      <linearGradient id="sp-fade">
        <stop stop-color="#111438"/>
        <stop offset=".07" stop-color="#111438" stop-opacity=".97"/>
        <stop offset=".31" stop-color="#111438" stop-opacity=".53"/>
        <stop offset=".53" stop-color="#111438" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="sp-mist">
        <stop stop-color="#a795ff" stop-opacity=".66"/>
        <stop offset=".42" stop-color="#814aff" stop-opacity=".37"/>
        <stop offset=".76" stop-color="#6342ff" stop-opacity=".16"/>
        <stop offset="1" stop-color="#7443ff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sp-blue">
        <stop stop-color="#50cbff" stop-opacity=".44"/>
        <stop offset=".32" stop-color="#478dff" stop-opacity=".38"/>
        <stop offset="1" stop-color="#415cff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sp-star">
        <stop stop-color="#fff"/>
        <stop offset=".19" stop-color="#f5ebff" stop-opacity=".78"/>
        <stop offset=".44" stop-color="#c2c6ff" stop-opacity=".33"/>
        <stop offset="1" stop-color="#94b9ff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sp-halo">
        <stop offset=".46" stop-color="#b6ceff" stop-opacity=".84"/>
        <stop offset=".55" stop-color="#9479ff" stop-opacity=".53"/>
        <stop offset=".68" stop-color="#947dff" stop-opacity=".18"/>
        <stop offset="1" stop-color="#7965ff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sp-body" cx=".19" cy=".14" r=".9">
        <stop stop-color="#fffbc8"/>
        <stop offset=".19" stop-color="#ffceb2"/>
        <stop offset=".41" stop-color="#ed98b4"/>
        <stop offset=".64" stop-color="#ad77da"/>
        <stop offset=".8" stop-color="#6b65d4"/>
        <stop offset="1" stop-color="#312f85"/>
      </radialGradient>
      <radialGradient id="sp-night" cx=".2" cy=".08" r=".94">
        <stop offset=".4" stop-color="#2c277c" stop-opacity="0"/>
        <stop offset=".6" stop-color="#3e2b88" stop-opacity=".11"/>
        <stop offset=".72" stop-color="#312675" stop-opacity=".48"/>
        <stop offset=".81" stop-color="#1e2064" stop-opacity=".79"/>
        <stop offset=".95" stop-color="#101549" stop-opacity=".96"/>
        <stop offset="1" stop-color="#242469" stop-opacity=".9"/>
      </radialGradient>
      <radialGradient id="sp-air">
        <stop offset=".76" stop-color="#9f83ff" stop-opacity="0"/>
        <stop offset=".95" stop-color="#aba4ff" stop-opacity=".09"/>
        <stop offset=".986" stop-color="#b0baff" stop-opacity=".4"/>
        <stop offset="1" stop-color="#e0e3ff" stop-opacity=".72"/>
      </radialGradient>
      <linearGradient id="sp-light" x1="0" y1="0" x2=".78" y2=".68">
        <stop stop-color="#fffff3"/>
        <stop offset=".29" stop-color="#fff9be"/>
        <stop offset=".62" stop-color="#ffc7b7" stop-opacity=".5"/>
        <stop offset="1" stop-color="#ffc7b7" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sp-ring" gradientUnits="userSpaceOnUse" x1="-94" x2="94">
        <stop stop-color="#b9d6ff"/>
        <stop offset=".13" stop-color="#f6ebff"/>
        <stop offset=".32" stop-color="#ffccbc"/>
        <stop offset=".61" stop-color="#b995f4"/>
        <stop offset=".84" stop-color="#7e7fe9"/>
        <stop offset="1" stop-color="#b3acff"/>
      </linearGradient>
      <radialGradient id="sp-moon" cx=".14" cy=".14" r=".86">
        <stop stop-color="#f5fbff"/>
        <stop offset=".28" stop-color="#a1d5ff"/>
        <stop offset=".62" stop-color="#6585eb"/>
        <stop offset=".84" stop-color="#373987"/>
        <stop offset="1" stop-color="#191e57"/>
      </radialGradient>
      <clipPath id="sp-disc">
        <circle r="51"/>
      </clipPath>
    </defs>
    <rect width="538" height="190" fill="url(#sp-sky)"/>
    <g transform="translate(312 104) rotate(-23)">
      <ellipse cy="-10" rx="293" ry="105" fill="url(#sp-mist)"/>
      <ellipse cx="-46" cy="-17" rx="176" ry="42" fill="url(#sp-blue)" opacity=".7"/>
      <ellipse cx="52" cy="27" rx="202" ry="42" fill="url(#sp-mist)" opacity=".69"/>
      <ellipse cx="-99" cy="18" rx="162" ry="20" fill="url(#sp-mist)" opacity=".46"/>
      <ellipse cx="-140" cy="14" rx="102" ry="30" fill="url(#sp-blue)" opacity=".52"/>
    </g>
    <ellipse cx="515" cy="145" rx="139" ry="81" fill="url(#sp-blue)" opacity=".67"/>
    <ellipse cx="363" cy="75" rx="116" ry="101" fill="url(#sp-blue)" opacity=".56"/>
    <path d="M266.8 170.9h.01M354.0 167.0h.01M366.9 9.1h.01M145.7 136.5h.01M315.4 42.5h.01M189.8 131.3h.01M231.2 25.1h.01M305.9 116.7h.01M281.5 111.6h.01M56.2 144.8h.01M38.9 111.5h.01M65.4 88.5h.01M198.9 157.4h.01M413.7 37.1h.01M311.4 110.7h.01M276.5 42.8h.01M105.7 12.8h.01M374.0 12.5h.01M54.3 6.9h.01M97.0 188.9h.01M387.2 34.3h.01M87.4 99.5h.01M72.8 177.1h.01M261.6 141.0h.01M521.4 148.6h.01M252.2 16.5h.01M111.3 136.7h.01M324.7 74.9h.01M40.1 46.8h.01M69.0 43.3h.01M534.4 150.0h.01M308.7 90.2h.01M293.0 58.0h.01M357.7 187.5h.01M223.0 147.9h.01M213.4 51.8h.01M313.9 62.4h.01M374.5 41.6h.01M142.2 181.7h.01M271.8 12.1h.01M293.5 93.1h.01M161.5 181.7h.01M432.0 59.5h.01M239.6 113.9h.01M213.9 98.9h.01M330.5 98.7h.01M365.9 172.1h.01M267.8 148.5h.01M369.8 44.1h.01M189.0 117.3h.01M381.9 16.3h.01M393.2 38.6h.01M202.7 25.5h.01M33.8 87.8h.01M117.0 90.7h.01M366.7 6.3h.01M513.8 76.4h.01M408.3 26.3h.01M451.4 75.5h.01M508.2 132.6h.01M104.9 141.8h.01M333.8 166.2h.01M202.9 140.6h.01M529.3 127.1h.01M277.7 76.6h.01M205.9 39.0h.01M220.7 104.4h.01M357.7 41.6h.01M330.4 64.3h.01M135.3 179.0h.01M83.8 97.8h.01M359.9 179.6h.01M129.9 182.1h.01M282.5 146.9h.01M166.2 155.4h.01M253.9 86.9h.01M132.1 42.1h.01M60.1 140.9h.01M273.7 40.8h.01M531.3 131.0h.01M200.6 113.6h.01M43.9 11.0h.01" fill="none" stroke="#e0ecff" stroke-width="0.7" stroke-linecap="round" opacity="0.45"/>
    <path d="M190.6 125.1h.01M217.7 135.7h.01M278.7 145.1h.01M457.3 60.7h.01M171.0 188.5h.01M406.7 42.3h.01M317.6 93.9h.01M192.7 18.8h.01M373.6 182.4h.01M49.6 163.6h.01M30.9 147.0h.01M337.8 66.3h.01M194.6 21.5h.01M275.4 139.5h.01M194.6 102.8h.01M191.7 112.3h.01M501.7 138.6h.01M134.3 170.2h.01M78.6 140.0h.01M312.3 109.8h.01M229.9 3.3h.01M505.5 160.3h.01M280.9 125.6h.01M335.1 45.0h.01M468.4 170.2h.01M284.3 110.1h.01M108.3 58.3h.01M180.9 112.7h.01M365.8 166.2h.01M232.8 118.5h.01M340.6 30.4h.01M314.3 71.5h.01M78.4 184.0h.01M339.3 163.6h.01M212.4 130.1h.01M344.5 54.1h.01M193.1 95.8h.01M196.7 157.6h.01M284.9 143.1h.01M94.5 4.6h.01M132.0 94.8h.01M296.8 186.4h.01M213.1 141.8h.01M401.2 6.3h.01M117.4 143.5h.01M269.3 81.9h.01M145.9 20.0h.01M133.8 112.6h.01M232.6 89.4h.01M165.3 125.7h.01M123.3 135.8h.01M87.5 55.2h.01M71.9 88.6h.01M70.1 158.7h.01M173.7 83.4h.01M236.7 20.9h.01M488.3 75.8h.01M51.7 62.6h.01M28.1 167.9h.01M31.7 162.0h.01M98.5 180.8h.01M347.1 57.9h.01M109.7 37.7h.01" fill="none" stroke="#e3eaff" stroke-width="0.96" stroke-linecap="round" opacity="0.64"/>
    <path d="M28.4 180.9h.01M342.6 54.1h.01M283.4 108.3h.01M315.6 105.1h.01M166.5 133.7h.01M82.2 138.0h.01M339.4 66.4h.01M532.5 159.4h.01M472.3 55.4h.01M31.8 74.4h.01M307.0 55.1h.01M307.7 49.5h.01M507.7 163.7h.01M143.8 145.9h.01M98.9 166.7h.01M140.5 111.4h.01M307.9 69.6h.01M50.2 167.5h.01M54.4 107.2h.01M398.1 41.0h.01M240.8 95.7h.01M301.4 78.1h.01M377.4 148.3h.01M428.8 148.5h.01M332.5 79.8h.01M223.1 65.7h.01M524.3 57.7h.01M412.3 27.9h.01M309.3 56.6h.01M95.4 86.3h.01M302.2 1.5h.01M226.6 33.1h.01M382.8 27.3h.01M170.9 92.8h.01" fill="none" stroke="#e6efff" stroke-width="1.28" stroke-linecap="round" opacity="0.82"/>
    <path d="M122.2 29.7h.01M419.8 172.3h.01M292.4 2.5h.01M392.3 16.4h.01M127.6 56.6h.01M51.4 53.0h.01M283.1 116.5h.01M109.2 118.1h.01M56.1 56.7h.01M107.0 151.4h.01" fill="none" stroke="#ffebd1" stroke-width="1.74" stroke-linecap="round" opacity="0.89"/>
    <path d="M157.0 110.3h.01M222.6 143.3h.01M506.9 113.9h.01M211.8 99.7h.01M136.2 31.9h.01M207.8 163.6h.01M71.7 179.0h.01" fill="none" stroke="#f9f4ff" stroke-width="2.14" stroke-linecap="round" opacity="0.97"/>
    <g fill="url(#sp-star)">
      <circle cx="178" cy="112" r="5"/>
      <circle cx="307" cy="38" r="8"/>
      <circle cx="291" cy="161" r="6"/>
      <circle cx="488" cy="91" r="9"/>
      <circle cx="266" cy="82" r="4"/>
      <circle cx="234" cy="19" r="4"/>
      <circle cx="159" cy="43" r="4"/>
      <circle cx="444" cy="162" r="4"/>
    </g>
    <path fill="#f8fcff" d="M307 31l1 6 4.4 1-4.4.9-1 6-1-6-4.4-.9 4.4-1zM488 84l1 6 4 1-4 .8-1 6-1-6-4-.8 4-1zM291 156l.7 4.4 3.6.6-3.6.7-.7 5-.7-5-3.6-.7 3.6-.6zM178 108l.65 3.5 3 .5-3 .6-.65 4-.6-4-3-.6 3-.5z"/>
    <g transform="translate(214 64)">
      <circle r="25" fill="url(#sp-blue)"/>
      <circle r="12" fill="url(#sp-moon)" stroke="#a9d7ff" stroke-opacity=".45" stroke-width=".65"/>
      <path d="M-11.5 1.3Q-7-2 .2-1Q8-.4 10-5Q9-1 1 0Q-8 1-11.5 3Z" fill="#e9faff" opacity=".21"/>
      <path d="M-11.4-2.6A11.6 11.6 0 0 1 1-11.7" stroke="#d0f7ff" stroke-width="1" fill="none"/>
    </g>
    <g transform="translate(386 94) rotate(-17)">
      <circle r="92" fill="url(#sp-halo)" opacity=".86"/>
      <g stroke="url(#sp-ring)" fill="none">
        <path d="M-93 0a93 18 0 0 1 186 0" opacity=".77" stroke-width=".8"/>
        <path d="M-88 0a88 17 0 0 1 176 0" opacity=".62" stroke-width="2"/>
        <path d="M-82 0a82 15.7 0 0 1 164 0" opacity=".55" stroke-width="3.7"/>
        <path d="M-74 0a74 14 0 0 1 148 0" opacity=".45" stroke-width="1"/>
        <path d="M-62 0a62 12 0 0 1 124 0" opacity=".21" stroke-width="2.4"/>
      </g>
      <circle r="51" fill="url(#sp-body)"/>
      <g clip-path="url(#sp-disc)">
        <path fill="#fff3cb" opacity=".31" d="M-55-49Q-11-26 54-44V-41Q0-19-55-43Z"/>
        <path fill="#e878a2" opacity=".43" d="M-55-40Q-14-19 55-37V-30Q4-13-21-25Q-43-30-55-31Z"/>
        <path fill="#fff0da" opacity=".35" d="M-55-31Q-8-11 54-28L56-22Q8-6-55-26Z"/>
        <path fill="#fff6dd" opacity=".57" d="M-56-27Q-17-11-3-16C12-20 33-16 53-24C31-13 20-18-4-13Q-27-10-56-22Z"/>
        <path fill="#e689ae" opacity=".62" d="M-56-21Q-27-9-6-12Q17-14 18-12Q25-10 51-19V-12Q23-6 12-9Q-33-2-56-16Z"/>
        <path fill="#ffd0b9" opacity=".43" d="M-53-15Q-21-4 1-8C18-12 38-6 54-15L56-1Q28 7 1 1Q-34 2-55-6Z"/>
        <g fill="none" stroke-linecap="round">
          <path stroke="#fff5d4" opacity=".54" d="M-51-6Q-21 2 18-1T51-6M-37-29Q-13-20 2-22"/>
          <path stroke="#c8609a" opacity=".46" d="M-55-2C-14 8 27 7 55-4M-40-18Q-26-12-9-14"/>
          <path stroke="#ffdabc" opacity=".65" stroke-width="1.8" d="M-55 0Q-32 10-2 7T42 4"/>
          <path stroke="#e497c3" stroke-width="4" d="M-56 5Q-29 15-3 11Q18 8 58 5"/>
          <path stroke="#8a5cca" stroke-width="4" opacity=".6" d="M-52 11Q-17 22 50 12"/>
          <path stroke="#f89fc0" stroke-width="2" d="M-51 15Q-32 21-3 19T52 15"/>
          <path stroke="#bc75cb" stroke-width="6" d="M-51 23Q-23 29 55 21"/>
          <path stroke="#e999c6" stroke-width="2" d="M-44 27Q4 37 52 24M-45 29Q-26 34-8 34"/>
          <path stroke="#6849a7" stroke-width="4" d="M-47 33Q-13 43 46 34"/>
          <path stroke="#c19ddd" opacity=".67" d="M-46 38Q-15 47 37 38"/>
        </g>
        <circle r="51" fill="url(#sp-night)"/>
        <path fill="#1d144c" opacity=".51" d="M-52 11Q0 28 52 12V21Q6 32-51 18Z"/>
        <path fill="none" stroke="#271a58" opacity=".55" d="M-52 19Q-25 29 19 26"/>
        <circle r="51" fill="url(#sp-air)"/>
        <circle r="50.7" fill="none" stroke="url(#sp-light)" stroke-width="2.8"/>
      </g>
      <path fill="url(#sp-ring)" opacity=".42" d="M-88 0a88 17 0 0 0 176 0H73a73 13.9 0 0 1-146 0Z"/>
      <path fill="url(#sp-ring)" opacity=".32" d="M-71 0a71 13.3 0 0 0 142 0H63a63 12 0 0 1-126 0Z"/>
      <g fill="none" stroke="url(#sp-ring)">
        <path d="M-62 0a62 12 0 0 0 124 0" opacity=".53" stroke-width="1.2"/>
        <path d="M-74 0a74 14 0 0 0 148 0" opacity=".9" stroke-width="1"/>
        <path d="M-82 0a82 15.7 0 0 0 164 0" opacity=".75" stroke-width="2.2"/>
        <path d="M-88 0a88 17 0 0 0 176 0" stroke-width="1.5"/>
        <path d="M-93 0a93 18 0 0 0 186 0" opacity=".9" stroke-width=".8"/>
        <path d="M-97 0a97 19 0 0 0 194 0" opacity=".44" stroke-width=".6"/>
      </g>
      <path fill="none" d="M-87-2Q-96 8-36 15.4" stroke="#fff3da" stroke-width="1.1" opacity=".8"/>
      <circle cx="-77" cy="8" r="8" fill="url(#sp-star)"/>
      <circle cx="-77" cy="8" r="1.35" fill="white"/>
    </g>
    <g transform="translate(486 145)">
      <circle r="6.6" fill="url(#sp-moon)"/>
      <path d="M-6.6 0A6.6 6.6 0 0 1 1-6.5" fill="none" stroke="#ecd5ff" stroke-width=".9"/>
    </g>
    <rect width="538" height="190" fill="url(#sp-fade)"/>
    <path id="route" d="M78 155C121 112 163 159 210 148S264 109 283 93S322 62 344 77" fill="none" stroke="#ebeeff" stroke-width="1.55" stroke-opacity=".68" stroke-dasharray="3 6" stroke-linecap="round"/>
  `,

  sea: `
    <defs>
      <linearGradient id="sea-sky" x2="0" y2="1">
        <stop stop-color="#3389a8"/>
        <stop offset=".43" stop-color="#72c3c5"/>
        <stop offset=".82" stop-color="#ffdf9d"/>
        <stop offset="1" stop-color="#ffb16f"/>
      </linearGradient>
      <radialGradient id="sea-dawn">
        <stop stop-color="#fff7ae"/>
        <stop offset=".34" stop-color="#ffdc81" stop-opacity=".93"/>
        <stop offset=".68" stop-color="#ffc77e" stop-opacity=".39"/>
        <stop offset="1" stop-color="#ffbd76" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="sea-bay" x2="0" y2="1">
        <stop stop-color="#8be0cd"/>
        <stop offset=".19" stop-color="#2fc7be"/>
        <stop offset=".57" stop-color="#079fa6"/>
        <stop offset="1" stop-color="#04687e"/>
      </linearGradient>
      <linearGradient id="sea-glint" x2="0" y2="1">
        <stop stop-color="#fff6a4"/>
        <stop offset=".37" stop-color="#ffe597"/>
        <stop offset="1" stop-color="#ffe59c" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sea-grass" x1=".06" y1=".05" x2=".9" y2=".9">
        <stop stop-color="#f6cc67"/>
        <stop offset=".33" stop-color="#9ab85b"/>
        <stop offset=".73" stop-color="#318870"/>
        <stop offset="1" stop-color="#146c66"/>
      </linearGradient>
      <linearGradient id="sea-ivory">
        <stop stop-color="#fff0b5"/>
        <stop offset=".47" stop-color="#fffae1"/>
        <stop offset=".48" stop-color="#ffc495"/>
        <stop offset=".76" stop-color="#ffd5a5"/>
        <stop offset=".77" stop-color="#b77e72"/>
        <stop offset="1" stop-color="#ac7261"/>
      </linearGradient>
      <linearGradient id="sea-vermilion">
        <stop stop-color="#fa6c36"/>
        <stop offset=".17" stop-color="#ff5730"/>
        <stop offset=".47" stop-color="#fb4825"/>
        <stop offset=".48" stop-color="#d83322"/>
        <stop offset=".76" stop-color="#cd2921"/>
        <stop offset=".77" stop-color="#91233a"/>
      </linearGradient>
      <linearGradient id="sea-edge">
        <stop stop-color="#075c70"/>
        <stop offset=".09" stop-color="#075c70"/>
        <stop offset=".35" stop-color="#075c70" stop-opacity=".88"/>
        <stop offset=".67" stop-color="#075c70" stop-opacity=".36"/>
        <stop offset="1" stop-color="#075c70" stop-opacity="0"/>
      </linearGradient>
      <g id="sea-palm">
        <path fill="#724b3a" d="M-8 35Q-1 12-1 0h2Q2 14-4 35Z"/>
        <path fill="#e49b52" d="M-8 35Q-1 12-1 0Q.5 10-6 35Z"/>
        <path fill="#10534e" d="M0 0Q-16-4-20 11q4-4 8-5l1-3v2l5-2 1-2v2L0 1q-10 5-8 17l3-8 2-1-1-1L0 2q0 11 8 14l-2-6-2-1h2L1 1q8 2 14 12l-1-5-2-1h2Q10-2 0 0"/>
        <path fill="#196a54" d="M0 1Q-8-13-22-6l11 1 1-1v2L0 1Q4-12 17-9l-8 4-2-1 1 2-8 5Q10-6 21 1L8 0 7-2 6 0Z"/>
        <path fill="#6da456" d="M0 0Q-8-14-22-6q12-5 22 6M0 1q1-12 17-10Q6-9 0 1M0 0q-4-12-12-13Q-5-13 0 0M-1 0Q-14-4-20 11q5-12 19-11"/>
      </g>
    </defs>
    <!-- Warm light over the headlands -->
    <path fill="url(#sea-sky)" d="M0 0H538V100H0Z"/>
    <ellipse cx="285" cy="64" rx="136" ry="102" fill="url(#sea-dawn)"/>
    <circle cx="285" cy="60" r="32" fill="#fff1a4" opacity=".34"/>
    <circle cx="285" cy="60" r="24" fill="#fffbc5"/>
    <g fill="#fff3ce">
      <path d="M96 44h14q6-8 17-5 6-17 27-11 15-18 33-3 20-3 26 11 15-4 24 3 8-1 17 4l-63 2 31 3-130 1Z" opacity=".76"/>
      <path d="M147 51h44l-5 2h-53ZM201 55l64-1 16 1-81 2Zm111-16h13q8-8 14-6 6-10 13-8 6-12 21-9l10 5-9 15-18 3-45 2Z" opacity=".76"/>
      <path d="M288 68h43l-34 2h-31Zm25-6q14-6 26-4 9-8 22-4 8-3 17-1v7Zm107 1q8-6 17-5 7-7 17-3 12-5 20-3 23-5 38 3 14-2 26 4v12H408Z" opacity=".65"/>
    </g>
    <g fill="#134959">
      <path d="M226 23q6-2 10 1 2-6 9-7-7 3-8 10-4-4-11-4M247 34q6-2 10 2 2-5 8-5-6 2-8 7-4-4-10-4M259 14q4-2 7 1 2-4 6-4-4 1-6 6-2-3-7-3"/>
    </g>
    <path fill="#69acaa" d="M0 42l138 9 30 21 17-11 14 8 6-4 17 9 15-2 23 10 15-1 17 8 18-6 13-2 9-5 11 1 12-9 12-2 20 8 47-3 27 5 44-7 33 7v19H0Z"/>
    <path fill="#388d95" d="M0 37l154 20 16 17 19 4 14-5 21 12 20 1 14 7H0Zm300 54 20-5 10 1 11-6 21-3-8 16h-54Z"/>
    <path fill="#155f70" d="M0 30l104 8 22 22 21-3 19 14 9 3 6 9 17 4 4 7H0Z"/>
    <!-- Open sea, reflected sunlight and the reef in the lee of the island -->
    <path fill="url(#sea-bay)" d="M0 91H538V190H0Z"/>
    <path fill="#e7f5d3" opacity=".68" d="M178 91h159l-49 1-22 2-20-1-68-1Zm-30 7 82-1-9 2h-77Zm42 4h34l-24 2Zm34 5h25l-8 1h-29Zm72 5h41l-5 1h-33Z"/>
    <path fill="url(#sea-glint)" d="M249 91h76l-43 3 33 1-17 2 13 1-40 2 26 1-4 2 16 2-33 2 20 1 6 1-58 2 28-3-18-1 17-3-18-1 23-2-34-1 22-3-23-1 24-2Zm22 22 46-1-7 2-46 2 7-1-12-1Zm-30 6 55-2-13 2 24 2-53 2 18-2Zm8 9 65-3-16 4-29 1Zm29 6 48-1-18 2-39 2Zm-33 10 58-4-10 3Zm25 5h57l-52 6Z"/>
    <path fill="#0c7886" d="M342 107q49-9 196-4v20l-25 7-94-2-24-4-29-1 31-4-32-4 10-2Z"/>
    <path fill="#e3f7d2" d="M326 109q32-9 151-7l-8 8-65 2-42-1h-12l9-2Z"/>
    <path fill="#c9eee1" opacity=".72" d="M176 114l18-2 30-1-11 2Zm-23 13q27-8 58-5l-43 5Zm43 9q23-5 44-3l-18 1Zm113-29 27-2v1Zm65 9 25 1 19 2-26-1Z"/>
    <!-- Beacon tower, gallery, and lantern -->
    <path fill="#15475a" d="M357 94V83l8-8h21v18Z"/>
    <path fill="#ffedba" d="M358 82l7-6 7 6v11h-14Z"/>
    <path fill="#db4825" d="M355 83l10-10h19l5 10h-17l-7-7-7 7Z"/>
    <path fill="#21404c" d="M362 85h4v7h-4Zm7-1h2v3h-2Z"/>
    <path fill="url(#sea-ivory)" d="M377 37h15l6 54h-27Z"/>
    <path fill="url(#sea-vermilion)" d="M376.7 39h15.6l1.3 12.5q-8-1.2-18.2 0ZM374 64q10-1 21 0l1.4 12q-12-1-23.8 0Z"/>
    <path fill="#633845" opacity=".43" d="M377 38h15l.6 6-7-2-9 1Z"/>
    <path fill="#163a4b" d="M372 32h25v3l-5 5h-15l-5-5Zm5-11h15v11h-15Zm3 35a1.7 1.7 0 0 1 3.4 0v4H380Zm-1.7 26a2.6 2.6 0 0 1 5.2 0v8h-5.2Z"/>
    <path fill="#f6b453" d="M379 22h11v9h-11Z"/>
    <path fill="#fff7c5" d="M380 22h7v7h-7Z"/>
    <path fill="#183c4e" d="M373 21q1-6 10-8v-3h3v3q8 2 10 8Z"/>
    <path fill="#ed4e26" d="M374 20q2-5 10-7 6 2 8 7Z"/>
    <path d="M377 19q1-4 7-5" fill="none" stroke="#ffaf54" stroke-width="1.4"/>
    <circle cx="384.5" cy="9" r="1.7" fill="#113f51"/>
    <path stroke="#16394a" stroke-width="1.1" fill="none" d="M373 33v-6h23v6m-19-6v6m5-12v11m5-11v11m5-5v6"/>
    <path stroke="#ffd892" fill="none" d="M372 34h21"/>
    <!-- Palm-fringed cliffs and a winding path -->
    <path fill="#124e51" d="M335 106l3-6 9-5 2-4 26-4 16 1 11-8 12 2 6-7 8 2 10-8 14 1 7-3 17 8 17-5 16 4 16-2 13 4v36l-28-3-26 5-28-3-43 2-14-5-48 1Z"/>
    <path fill="url(#sea-grass)" d="M335 105q4-7 13-10 2-10 22-8 13-2 25 2 17-9 23-5 14-17 20-11 9-6 16-3 20 4 26 18l-46 2-18 8-19-1-27 3Z"/>
    <path fill="#f9dc84" d="M380 88q26 4 0 6-14 3-16 5l-9 2q9-6 22-8t3-5"/>
    <path fill="#ea9752" d="M336 106l3-5 9-3 7 1 6-2 5 1 15-3 8 3 12-3 7 2 10-3 11-1-3 9-42 5-23-2-13 3Z"/>
    <path fill="#9b5641" d="M348 108l6-9 7-2-1 6 5-3 3 1 13-6-5 9 6-3 5-4-2 11-13-2-9 2Zm47-9 7-4 5 6-14 5Zm19-1 16-5-7 11-10 1Z"/>
    <path fill="#153c4c" d="M333 108l4-4 7-1 5 4 5-1 8-4 4 4 10-2 6-3 5 3 10-1 5-5 7 3 4-3 17 2 9-8 12-1 11 4 27-5 49 8v27l-41-4-29 4-24-6-35-5-13-6-32 2-18-2Z"/>
    <use href="#sea-palm" transform="translate(423 59) scale(.78)"/>
    <use href="#sea-palm" transform="translate(405 66) scale(-.6 .6)"/>
    <use href="#sea-palm" transform="translate(479 60) scale(.83)"/>
    <path fill="#2a8064" d="M408 91q8-13 14-7 3-10 14-6 5-9 16-4 7-2 13 5 8-10 17-6 6-10 19-2 9-5 18 1 11-4 19 1v19l-30 5-63-5Z"/>
    <path fill="#103e42" d="M407 100q4-6 11-6 5-10 14-8 9-8 18-2 9-8 22-3 14-7 20 3 5-4 14-3 10-10 18-4 5-9 14-4v34l-39-5-35-5-21 3-19-4Z"/>
    <path fill="#ffbb67" d="M411 108q23-10 48-9l24-4 55 4v23l-29 1-40-6Z"/>
    <path fill="#af5e3e" d="M418 109l16-7-3 7 6 2 8-10 13-2-5 9 6-3 5-7 16-2-12 13 11-2 12-9 9 5 12-2 15 4 11-3v20l-48 1-40-9Z"/>
    <path fill="#153f4c" d="M398 110l12-5 4 5 10-2 4 4 16-3 3 4 16-5 5 5 7-4 5 4 5-6 14 1 5 7 7-5 27 2v23l-44 1-55-12-10-5Z"/>
    <path fill="#d4f7de" d="M378 111q12-4 24 0l12 4 20 1 19 4 22-1 18 7 45-4v9l-39 4-25-11-28-1-23-5-16-1-12-6Z"/>
    <!-- Foaming shallows -->
    <path fill="#1fcec0" d="M347 133q50-16 101-6 58 9 90 1v62H354q32-11 62-14 71-16 26-32-26-10-95-11Z"/>
    <path fill="#74e4c4" d="M384 129q36-7 95 2t59-4v44l-25 19H399q125-44 26-55Z"/>
    <path fill="#e7f8d6" d="M532 134q-22 6-62-2-29-6-57-4 21-5 49-1l41 5 35-5v21l-25 8-36 34h-29q69-35 52-47l-13-5q21 0 45-4Z"/>
    <path fill="#ffda91" d="M538 134l-23 6q12 5-5 18l-49 32h77Z"/>
    <path fill="#faad60" d="M538 150q-5 10-40 40h40Z"/>
    <path fill="#00697b" d="M0 168q87 9 177 2 94-2 132-12-55 20-121 22l-100 10H0Zm184 22q105-12 145-31 42-11 92-4-77 0-130 35Z" opacity=".8"/>
    <path fill="#8af2d6" opacity=".68" d="M109 170q43 5 86-2-41 9-86 2Zm163-8 35-8 26-3-30 6Zm45-23q46-9 78 0-27-4-78 0Zm11 46q47-15 84-29-16 11-84 29Zm50-35 47-4q-21 6-47 4ZM217 181l28-4-7 3Z"/>
    <path fill="#fbffe1" d="M308 172l32-9-21 8Zm21-44 14-1-12 2Zm98 13 28 3-15 1Zm-78 33 26-8-14 6Zm45-10 23-8-6 4Zm-184-37 22-3-10 3Z"/>
    <path fill="#0e4951" d="M538 156q-9 2-22 14 8-3 12-3-15 5-24 17l20-9-16 15h30Z"/>
    <path fill="url(#sea-edge)" d="M0 0H258V190H0Z"/>
    <path id="route" d="M76 163C126 131 155 156 202 149S255 125 287 123S326 130 354 114" fill="none" stroke="#fff9d8" stroke-width="1.65" stroke-linecap="round" stroke-dasharray="3 5" opacity=".72"/>
  `,

  train: `
    <defs>
      <linearGradient id="tr-sky" x2="0" y2="1">
        <stop offset="0.0" stop-color="#ff9aa0"/>
        <stop offset="0.5" stop-color="#ffc799"/>
        <stop offset="1.0" stop-color="#ffedb5"/>
      </linearGradient>
      <linearGradient id="tr-slip" x2=".42">
        <stop offset="0.0" stop-color="#94395d"/>
        <stop offset="0.33" stop-color="#94395d99"/>
        <stop offset="0.67" stop-color="#94395d10"/>
        <stop offset="1.0" stop-color="#94395d00"/>
      </linearGradient>
      <linearGradient id="tr-water" x2="0" y2="1">
        <stop offset="0.0" stop-color="#c6738b"/>
        <stop offset="0.33" stop-color="#ffbf95"/>
        <stop offset="0.67" stop-color="#fea17d"/>
        <stop offset="1.0" stop-color="#ae527b"/>
      </linearGradient>
      <linearGradient id="tr-mtn" x2="0" y2="1">
        <stop offset="0.0" stop-color="#b56989"/>
        <stop offset="1.0" stop-color="#f8a48a"/>
      </linearGradient>
      <linearGradient id="tr-bridge" x2="0" y2="1">
        <stop offset="0.0" stop-color="#733557"/>
        <stop offset="1.0" stop-color="#482443"/>
      </linearGradient>
      <g id="tr-tree">
        <path d="M1 2L-1-18L-12-31M-1-11L7-25L21-37M2-19L-1-34" stroke="#71314e" stroke-width="2.3"/>
        <path d="M-28-33Q-39-40-26-45Q-28-55-11-54Q3-65 9-54Q18-56 22-48Q34-52 31-40Q40-31 27-27Q24-20 17-25Q8-16-1-24Q-15-21-19-29Q-31-24-28-33" fill="#e65075"/>
        <path d="M-28-36Q-37-40-26-45Q-28-55-11-54Q3-65 9-54Q18-56 22-48Q34-52 31-40L25-42Q19-29 10-35Q4-27-6-33Q-10-39-19-36Q-24-40-28-36" fill="#ff8d98"/>
        <path d="M-27-44Q-27-55-11-54Q3-65 9-54Q16-56 22-48Q17-48 14-44Q5-50 1-45Q-6-42-7-48Q-13-43-17-46Z" fill="#ffd2c8"/>
        <path d="M-24-35L-19-37M1-38l2 1M19-32l4-2M-8-30l4 2M24-44l3 1" stroke-linecap="round" stroke="#ffc8b2" stroke-width="2"/>
      </g>
      <g id="tr-pine">
        <path d="M0 0V-27" stroke="#602745" stroke-width="1.5"/>
        <path d="M0-38L-7-19L-4-20L-11-7L10-8L4-21L7-20Z" fill="#602745"/>
      </g>
    </defs>
    <rect width="538" height="190" fill="url(#tr-sky)"/>
    <circle cx="221" cy="67" r="60" fill="#fff1c2" opacity=".21"/>
    <circle cx="221" cy="67" r="43" fill="#fff1c2" opacity=".26"/>
    <circle cx="221" cy="67" r="32" fill="#fff4cc"/>
    <g fill="#fff0cd" opacity=".77">
      <path d="M28 48q22-7 43-7q11-13 22-11q8-16 26 1q23-6 28 9l31 2 29 5Z"/>
      <path d="M252 30l76-7q24-18 45-6q15-9 29 8l64 6Z"/>
      <path d="M334 60q20-9 46-7q22-30 38-9q18-6 28 7l68 7Z"/>
    </g>
    <path d="M82 104Q182 85 245 61L280 33L300 33Q360 87 491 102Z" fill="url(#tr-mtn)"/>
    <path d="M245 61L280 33L300 33Q320 52 346 62L323 57L328 65L307 52L317 71L292 48L287 58L283 51L264 63L273 51L249 68L257 58Z" fill="#fff0d1"/>
    <path d="M264 63L249 79L269 66L279 59L263 83L307 51L299 66L341 89L211 100Z" fill="#af557b" opacity=".32"/>
    <path d="M0 62L92 80L112 73Q146 98 190 97L283 93L361 80L415 94L491 55L538 79V121H0Z" fill="#c06884"/>
    <path d="M0 85Q109 63 183 105L293 101Q367 87 394 85L411 89L472 65L545 94V113H0Z" fill="#994771"/>
    <rect y="106" width="538" height="84" fill="url(#tr-water)"/>
    <path d="M246 123h22" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M228 176h23" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M177 142h22" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M303 126h4" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M237 133h2" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M228 108h4" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M151 183h3" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M192 136h19" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M147 111h16" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M353 135h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M160 178h15" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M255 147h13" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M249 174h7" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M125 137h16" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M179 136h3" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M196 135h23" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M337 111h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M352 128h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M289 180h23" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M357 139h6" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M191 162h16" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M306 155h7" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M164 130h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M157 114h5" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M360 173h3" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M350 150h19" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M338 162h17" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M297 171h12" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M256 112h3" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M301 176h12" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M345 126h5" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M209 147h21" stroke="#fff2be" stroke-opacity="0.7" stroke-width="2"/>
    <path d="M157 158h14" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M159 149h15" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M298 109h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M287 186h7" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M172 175h9" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M196 180h16" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M206 146h10" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M233 154h22" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M317 123h17" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M217 170h5" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M261 173h4" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M351 185h18" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M156 160h14" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M223 128h18" stroke="#fff2be" stroke-opacity="0.7" stroke-width="2"/>
    <path d="M164 145h13" stroke="#fff2be" stroke-opacity="0.25" stroke-width="2"/>
    <path d="M156 134h23" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1"/>
    <path d="M210 136h6" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1.5"/>
    <path d="M146 134h18" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M160 108h11" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="M230 125h17" stroke="#fff2be" stroke-opacity="0.7" stroke-width="1"/>
    <path d="M358 148h18" stroke="#fff2be" stroke-opacity="0.25" stroke-width="1.5"/>
    <use href="#tr-tree" transform="translate(473 120) scale(0.71) rotate(0)"/>
    <use href="#tr-tree" transform="translate(449 105) scale(0.5) rotate(0)"/>
    <use href="#tr-tree" transform="translate(418 111) scale(0.52) rotate(0)"/>
    <use href="#tr-tree" transform="translate(507 106) scale(0.6) rotate(0)"/>
    <use href="#tr-tree" transform="translate(412 101) scale(0.55) rotate(0)"/>
    <use href="#tr-tree" transform="translate(449 121) scale(0.67) rotate(0)"/>
    <use href="#tr-tree" transform="translate(417 121) scale(0.76) rotate(0)"/>
    <use href="#tr-tree" transform="translate(439 118) scale(0.79) rotate(0)"/>
    <use href="#tr-tree" transform="translate(436 110) scale(0.79) rotate(0)"/>
    <use href="#tr-tree" transform="translate(525 114) scale(0.53) rotate(0)"/>
    <use href="#tr-tree" transform="translate(477 117) scale(0.56) rotate(0)"/>
    <use href="#tr-tree" transform="translate(380 112) scale(0.58) rotate(0)"/>
    <use href="#tr-tree" transform="translate(462 101) scale(0.69) rotate(0)"/>
    <use href="#tr-tree" transform="translate(487 103) scale(0.59) rotate(0)"/>
    <use href="#tr-tree" transform="translate(374 118) scale(0.61) rotate(0)"/>
    <use href="#tr-tree" transform="translate(507 105) scale(0.57) rotate(0)"/>
    <use href="#tr-tree" transform="translate(483 115) scale(0.59) rotate(0)"/>
    <use href="#tr-tree" transform="translate(459 113) scale(0.77) rotate(0)"/>
    <use href="#tr-tree" transform="translate(435 117) scale(0.62) rotate(0)"/>
    <path fill="#84385f" d="M328 120L365 106L446 96L529 80L541 190H438L410 157L358 142Z"/>
    <path d="M0 126H538V140H0Z" fill="#612444"/>
    <path d="M59 128H478M59 136H478" stroke="#ef927e" stroke-width="2"/>
    <path d="M20 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M75 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M130 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M185 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M240 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M295 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M350 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <path d="M405 190v-51h55v51h-6v-21a21.5 21.5 0 0 0-43 0v21Z" fill="url(#tr-bridge)"/>
    <g transform="translate(406 119)">
      <path fill="#fff3d2" d="M-22 2V-19H21V3Z"/>
      <path fill="#59304c" d="M-31-18L-19-32H14L31-18Z"/>
      <path d="M-30-18H31" stroke="#ffd398" stroke-width="2"/>
      <path d="M-18 2V-11H-7V3M0-12H16V-4H0Z" fill="#913b59"/>
      <path d="M8-12V-4M0-8H16" stroke="#ffe3a1" stroke-width="1.5"/>
      <circle cy="-24" r="4.2" fill="#ffe7ce"/>
      <path d="M0-27V-24L2-23" stroke="#913b59" stroke-width="1.2"/>
      <path d="M-31 3H28V7H-32Z" fill="#d66257"/>
    </g>
    <path d="M133 57q7-6 13 0q2-8 10-9M165 38q6-1 9 3q5-6 9-5M334 37q6-2 10 1q3-6 7-6" stroke="#854363" stroke-width="1.8" stroke-linecap="round"/>
    <use href="#tr-tree" transform="translate(33 133) scale(1.68) rotate(0)"/>
    <use href="#tr-tree" transform="translate(92 128) scale(0.91) rotate(0)"/>
    <use href="#tr-tree" transform="translate(122 125) scale(0.67) rotate(0)"/>
    <use href="#tr-tree" transform="translate(512 133) scale(1.46) rotate(0)"/>
    <use href="#tr-tree" transform="translate(469 142) scale(1.6) rotate(0)"/>
    <use href="#tr-tree" transform="translate(533 145) scale(2.1) rotate(0)"/>
    <use href="#tr-tree" transform="translate(438 167) scale(1.15) rotate(0)"/>
    <use href="#tr-tree" transform="translate(500 208) scale(1.99) rotate(0)"/>
    <use href="#tr-tree" transform="translate(54 190) scale(1.08) rotate(0)"/>
    <use href="#tr-tree" transform="translate(111 205) scale(1.1) rotate(0)"/>
    <use href="#tr-tree" transform="translate(147 225) scale(1.4) rotate(0)"/>
    <use href="#tr-tree" transform="translate(400 217) scale(1.2) rotate(0)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(152 54) rotate(31)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(191 112) rotate(-52)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(452 100) rotate(20)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(206 114) rotate(-47)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(464 9) rotate(-14)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(366 39) rotate(15)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(420 61) rotate(-6)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(353 75) rotate(-24)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(426 170) rotate(-21)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(341 181) rotate(10)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(444 131) rotate(-34)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(307 16) rotate(-16)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(117 147) rotate(-48)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(278 113) rotate(5)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(227 48) rotate(6)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(338 112) rotate(12)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(460 84) rotate(-1)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(245 26) rotate(-9)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(474 161) rotate(15)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(379 118) rotate(17)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(308 35) rotate(-9)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(464 157) rotate(22)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(359 71) rotate(-46)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(503 29) rotate(28)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(86 24) rotate(-33)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(111 149) rotate(6)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(350 127) rotate(35)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(478 180) rotate(-53)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(443 8) rotate(-40)"/>
    <ellipse rx="2.6" ry="1.35" fill="#fff1db" opacity=".82" transform="translate(275 118) rotate(-39)"/>
    <rect width="538" height="190" fill="url(#tr-slip)"/>
    <path id="route" d="M87 125H390" fill="none" stroke="white" stroke-dasharray="2 6" stroke-width="2.5" stroke-linecap="round"/>
  `,

  dial: `
    <defs>
      <radialGradient id="au-bg" cx=".53" cy=".53" r=".61">
        <stop offset="0.0" stop-color="#095958"/>
        <stop offset="0.5" stop-color="#092932"/>
        <stop offset="1.0" stop-color="#071d2d"/>
      </radialGradient>
      <linearGradient id="au-lime" x1="0" y1=".8" x2="1" y2=".2">
        <stop offset="0.0" stop-color="#528eff"/>
        <stop offset="0.33" stop-color="#44e6ff"/>
        <stop offset="0.67" stop-color="#90ffb3"/>
        <stop offset="1.0" stop-color="#effc78"/>
      </linearGradient>
      <linearGradient id="au-edge" x2=".40">
        <stop offset="0.0" stop-color="#071d2d"/>
        <stop offset="1.0" stop-color="#071d2d00"/>
      </linearGradient>
      <pattern id="au-dots" width="11" height="11" patternUnits="userSpaceOnUse">
        <circle r=".85" fill="#85fdfd" opacity=".26" cx="1" cy="1"/>
      </pattern>
    </defs>
    <rect width="538" height="190" fill="url(#au-bg)"/>
    <rect width="538" height="190" fill="url(#au-dots)"/>
    <path d="M-12 133 C65 32 130 220 206 108.0 S387 57 549 70" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 136 C65 27 130 223 206 106.6 S387 63 549 73" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 139 C65 22 130 226 206 105.2 S387 69 549 76" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 142 C65 17 130 229 206 103.8 S387 75 549 79" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 145 C65 12 130 232 206 102.4 S387 81 549 82" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 148 C65 7 130 235 206 101.0 S387 87 549 85" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 151 C65 2 130 238 206 99.6 S387 93 549 88" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 154 C65 -3 130 241 206 98.2 S387 99 549 91" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 157 C65 -8 130 244 206 96.8 S387 105 549 94" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 160 C65 -13 130 247 206 95.4 S387 111 549 97" fill="none" stroke="#68e5ff" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 163 C65 -18 130 250 206 94.0 S387 117 549 100" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 166 C65 -23 130 253 206 92.6 S387 123 549 103" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 169 C65 -28 130 256 206 91.2 S387 129 549 106" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 172 C65 -33 130 259 206 89.8 S387 135 549 109" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 175 C65 -38 130 262 206 88.4 S387 141 549 112" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 178 C65 -43 130 265 206 87.0 S387 147 549 115" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 181 C65 -48 130 268 206 85.6 S387 153 549 118" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 184 C65 -53 130 271 206 84.2 S387 159 549 121" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <path d="M-12 187 C65 -58 130 274 206 82.8 S387 165 549 124" fill="none" stroke="#abfabc" stroke-opacity=".21" stroke-width=".75"/>
    <rect width="538" height="190" fill="url(#au-edge)"/>
    <circle cx="284" cy="100" r="92" fill="#07212e" fill-opacity=".92" stroke="#65ffe4" stroke-opacity=".24"/>
    <circle cx="284" cy="100" r="53" stroke="#6affdd" stroke-opacity=".19"/>
    <path d="M284 12v7" transform="rotate(-135.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-130.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-126.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-121.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-117.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(-112.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-108.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-103.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-99.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-94.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(-90.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-85.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-81.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-76.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-72.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(-67.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-63.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-58.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-54.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-49.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(-45.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-40.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-36.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-31.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-27.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(-22.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(-18.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-13.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-9.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(-4.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(0.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(4.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(9.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(13.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(18.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(22.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(27.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(31.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(36.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(40.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(45.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(49.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(54.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(58.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(63.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(67.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(72.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(76.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(81.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(85.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(90.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(94.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(99.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(103.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(108.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(112.5 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path d="M284 12v3" transform="rotate(117.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(121.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(126.0 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v3" transform="rotate(130.5 284 100)" stroke="#acffed" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M284 12v7" transform="rotate(135.0 284 100)" stroke="#acffed" stroke-opacity="1" stroke-width="2"/>
    <path id="route" d="M234.5 149.5A70 70 0 1 1 333.5 149.5" stroke="#25515d" stroke-width="12" stroke-linecap="round" fill="none"/>
    <g fill="#d9ffef" text-anchor="middle" font-family="Arial,sans-serif">
      <text x="284" y="78" font-size="11" letter-spacing="2.1" fill="#9ee5cd">达成率</text>
      <text id="meter-label" x="284" y="115" font-size="31" font-weight="bold" letter-spacing="-1">0%</text>
      <path d="M285 143l-9 14h7l-1 9 10-15h-8Z" fill="#b1ff9d"/>
      <text x="227" y="179" font-size="11">0</text>
      <text x="342" y="179" font-size="11">100</text>
    </g>
  `,

  paper: `
    <defs>
      <linearGradient id="pa-edge" x2=".33">
        <stop offset="0.0" stop-color="#fff3d9"/>
        <stop offset="1.0" stop-color="#fff3d900"/>
      </linearGradient>
      <linearGradient id="pa-bar" gradientUnits="userSpaceOnUse" x1="99" x2="429">
        <stop offset="0.0" stop-color="#f28839"/>
        <stop offset="0.5" stop-color="#ffb51a"/>
        <stop offset="1.0" stop-color="#ffce45"/>
      </linearGradient>
      <pattern id="pa-grid" width="19" height="19" patternUnits="userSpaceOnUse">
        <path stroke="#e9bb73" stroke-opacity=".53" stroke-width="1.25" d="M0 19V0H19"/>
      </pattern>
      <g id="pa-star">
        <path d="M0-11L3-4L11-3L5 2L7 10L0 6L-7 10L-5 2L-11-3L-3-4Z" fill="#ffca36" stroke-linejoin="round" stroke="#fffcf6" stroke-width="6"/>
        <path d="M0-11L3-4L11-3L5 2L7 10L0 6L-7 10L-5 2L-11-3L-3-4Z" stroke-linejoin="round" fill="#ffca36" stroke="#6e4328" stroke-width="1.6"/>
      </g>
      <g id="pa-paw" fill="#e6985c">
        <path d="M-11 1Q-2-14 9 0Q18 13 0 9Q-16 13-11 1"/>
        <ellipse cx="-14" cy="-8" rx="4" ry="5"/>
        <ellipse cx="-5" cy="-15" rx="4" ry="5"/>
        <ellipse cx="6" cy="-15" rx="4" ry="5"/>
        <ellipse cx="15" cy="-7" rx="4" ry="5"/>
      </g>
    </defs>
    <rect width="538" height="190" fill="#fff3d9"/>
    <rect width="538" height="190" fill="url(#pa-grid)"/>
    <rect width="538" height="190" fill="url(#pa-edge)"/>
    <g opacity=".48">
      <use href="#pa-paw" transform="translate(69 86) rotate(-24) scale(.63)"/>
      <use href="#pa-paw" transform="translate(91 52) rotate(23) scale(.62)"/>
      <use href="#pa-paw" transform="translate(459 158) rotate(29) scale(.68)"/>
      <use href="#pa-paw" transform="translate(497 134) rotate(54) scale(.65)"/>
    </g>
    <g stroke="#513220" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path d="M322 125Q362 116 357 80C355 60 379 56 380 77Q387 130 344 136Z" stroke="#fffefa" stroke-width="11"/>
      <path d="M322 125Q362 116 357 80C355 60 379 56 380 77Q387 130 344 136Z" fill="#ffab38"/>
      <path d="M359 81Q369 78 378 82M358 95Q366 93 378 99" stroke="#cc6327" stroke-width="6"/>
      <path id="pa-cat" d="M216 128Q194 111 201 84L210 39Q212 28 222 34L248 50Q269 45 288 50L316 34Q326 30 327 41L335 83Q343 117 322 128Z" stroke="white" stroke-width="11"/>
      <path d="M216 128Q194 111 201 84L210 39Q212 28 222 34L248 50Q269 45 288 50L316 34Q326 30 327 41L335 83Q343 117 322 128Z" fill="#ffb441"/>
      <path d="M218 122Q219 95 246 91Q267 69 291 90Q319 99 319 122Z" fill="#ffefcf" stroke="none"/>
      <path d="M215 61L219 43L236 55M304 55L319 43L322 62" fill="#f98b72" stroke="none"/>
      <path d="M258 51l-1 9M269 50v14M279 51l2 8" stroke-width="6" stroke="#e07927"/>
      <g fill="#61321c" stroke="none">
        <ellipse cx="239" cy="84" rx="4" ry="6"/>
        <ellipse cx="297" cy="84" rx="4" ry="6"/>
      </g>
      <path d="M261 94q3 6 7 0q4 6 8 0" stroke-width="2.6"/>
      <path d="M265 90h6l-3 3Z" fill="#603a29" stroke-width="1.6"/>
      <path d="M215 89l-22-4M215 97l-23 5M322 89l22-4M322 97l23 5" stroke-width="2.4"/>
      <path stroke="#f48a68" stroke-width="6" d="M225 94h8M303 94h8"/>
      <rect x="80" y="115" width="368" height="36" rx="18" fill="#fffdf3"/>
      <path d="M219 111C204 122 221 133 242 127Q253 120 241 111M293 111C278 122 295 133 316 127Q327 120 315 111" fill="#ffedc1"/>
      <path stroke-width="2" d="M227 123v5M234 123v5M302 123v5M309 123v5"/>
    </g>
    <path id="route" d="M99 133H429" fill="none" stroke="#f0dcbe" stroke-width="20" stroke-linecap="round"/>
    <use href="#pa-star" transform="translate(144 83) scale(1.18) rotate(-15)"/>
    <use href="#pa-star" transform="translate(174 42) scale(0.71) rotate(6)"/>
    <use href="#pa-star" transform="translate(406 53) scale(0.86) rotate(9)"/>
    <use href="#pa-star" transform="translate(468 88) scale(1.2) rotate(8)"/>
    <use href="#pa-star" transform="translate(149 172) scale(0.74) rotate(-14)"/>
    <use href="#pa-star" transform="translate(358 25) scale(0.64) rotate(17)"/>
    <path d="M124 47v13M117 54h14M400 90v12M394 96h12M378 163v11M372 169h12M81 161v9M77 166h8" stroke-linecap="round" stroke-width="3" stroke="#dc8040"/>
  `,
};
