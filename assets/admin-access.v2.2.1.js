/* SK Magic V2.2.1 - client-side UI access code. NOT server authorization. */
(()=>{
  'use strict';
  const ACCESS_SHA256='c39fa4bffeeadb5c443a473064ee40f43281f43b5cce3c197218d8bd2f7a2166';
  const SESSION_KEY='skmagic_quote_admin_session_v2.2.1';
  const $=id=>document.getElementById(id);
  let unlocked=false;
  try{unlocked=sessionStorage.getItem(SESSION_KEY)==='unlocked';}catch(e){}
  function updateUI(){
    document.body.classList.toggle('sq-admin-unlocked',unlocked);
    document.querySelectorAll('[data-page="settings"]').forEach(el=>{
      el.setAttribute('aria-hidden',String(!unlocked));el.tabIndex=unlocked?0:-1;
    });
    const page=$('page-settings');if(page)page.setAttribute('aria-hidden',String(!unlocked));
    const history=$('historyExportBtn');if(history){history.setAttribute('aria-hidden',String(!unlocked));history.tabIndex=unlocked?0:-1;}
    const badge=$('brandAccessBadge');if(badge)badge.textContent=unlocked?'ADMIN':'QUOTE';
  }
  function closeLogin(){const el=$('adminAccessBackdrop');if(el)el.hidden=true;const err=$('adminAccessError');if(err)err.textContent='';const input=$('adminAccessCode');if(input)input.value='';}
  function openLogin(){
    if(unlocked){document.querySelector('.nav-btn[data-page="settings"]')?.click();return;}
    const modal=$('adminAccessBackdrop');if(!modal)return;modal.hidden=false;
    requestAnimationFrame(()=>$('adminAccessCode')?.focus());
  }
  async function hashCode(input){
    const canonical=String(input||''); // Exact case-sensitive entry, including punctuation.
    const bytes=new TextEncoder().encode(canonical);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function verifyCode(code){
    if(!window.crypto?.subtle)throw new Error('HTTPS 환경에서만 인증할 수 있습니다.');
    return await hashCode(code)===ACCESS_SHA256;
  }
  function lock(){
    document.querySelector('.nav-btn[data-page="write"]')?.click();
    unlocked=false;
    try{sessionStorage.removeItem(SESSION_KEY);}catch(e){}
    updateUI();closeLogin();
  }
  function init(){
    updateUI();
    document.querySelectorAll('.sq-refresh-logo').forEach(btn=>btn.addEventListener('click',()=>setTimeout(()=>window.location.reload(),250)));
    document.querySelectorAll('[data-open-admin]').forEach(btn=>btn.addEventListener('click',openLogin));
    $('adminLogoutBtn')?.addEventListener('click',lock);
    $('adminAccessClose')?.addEventListener('click',closeLogin);
    $('adminAccessBackdrop')?.addEventListener('click',event=>{if(event.target===$('adminAccessBackdrop'))closeLogin();});
    $('adminAccessForm')?.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=event.currentTarget.querySelector('button[type="submit"]');
      const msg=$('adminAccessError');
      if(button)button.disabled=true;
      try{
        const verified=await verifyCode($('adminAccessCode')?.value);
        if(!verified){if(msg)msg.textContent='접근코드를 확인해주세요.';return;}
        unlocked=true;
        try{sessionStorage.setItem(SESSION_KEY,'unlocked');}catch(e){}
        updateUI();closeLogin();document.querySelector('.nav-btn[data-page="settings"]')?.click();
      }catch(e){if(msg)msg.textContent=e.message||'인증할 수 없습니다.';}
      finally{if(button)button.disabled=false;}
    });
    document.addEventListener('keydown',event=>{if(event.key==='Escape')closeLogin();});
  }
  window.SKMagicAdmin=Object.freeze({isUnlocked:()=>unlocked,openLogin,lock});
  document.addEventListener('DOMContentLoaded',init);
})();
