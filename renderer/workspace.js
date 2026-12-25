const panelHost=$('#panel');
document.documentElement.style.setProperty("--saturn-bg",'url("'+artByKey.saturn.split('href="')[1].split('"')[0]+'")');
$('#btn-orbit').onclick=$('#brand-mark').onclick=async()=>{
  await $('#btn-close').onclick();
  requestAnimationFrame(()=>expandOrbit());
};
$('#import-demand').onclick=()=>switchTab('webdata');
$('#ball-menu').addEventListener('pointerover',e=>{
 const item=e.target.closest('[data-quick]');
 if(!item)return;
 wrap.dataset.hover=item.dataset.quick;
});
$('#ball-menu').addEventListener('pointerout',e=>{
 if(!e.relatedTarget?.closest?.('[data-quick]'))delete wrap.dataset.hover;
});
$('#ball-menu').addEventListener('focusin',e=>{const btn=e.target.closest('[data-quick]');if(btn)wrap.dataset.hover=btn.dataset.quick});
$('#ball-menu').addEventListener('focusout',()=>delete wrap.dataset.hover);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&!wrap.hidden&&!menu.hidden) resetMenu();
});


// The desktop window rejects pop-ups. Use the isolated login window for ERP links.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || link.href !== erpLink || !bridge.openERP) return;
  event.preventDefault();
  showERPWindow();
});
switchTab('tasks');
