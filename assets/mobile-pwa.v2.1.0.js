/* SK Magic Quote Studio V2.1.0 — progressive enhancement only. */
(()=>{
  'use strict';
  const $=(id)=>document.getElementById(id);
  const MOBILE_QUERY='(max-width: 960px)';
  let pendingInstallPrompt=null;
  const explicitInstall=new URLSearchParams(location.search).get('install')==='1';
  const introKey='sk_magic_quote_install_intro_seen_v1';
  let installed=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  function isMobileLayout(){return window.matchMedia(MOBILE_QUERY).matches}
  function isIOS(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
  function isSafari(){return /Safari/i.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS|Chrome|Edg|OPR/i.test(navigator.userAgent)}
  function updateQuoteView(view,scroll=true){
    const page=$('page-write');if(!page)return;
    const next=view==='preview'?'preview':'editor';
    page.dataset.mobileView=next;
    document.querySelectorAll('[data-quote-view]').forEach(btn=>{
      const active=btn.dataset.quoteView===next;
      btn.classList.toggle('active',active);
      btn.setAttribute('aria-selected',String(active));
      btn.tabIndex=active?0:-1;
    });
    // The existing A4 preview uses a 794px paper width; remeasure only when
    // its container becomes visible, never change print-page typography.
    requestAnimationFrame(()=>requestAnimationFrame(fitMobilePaper));
    if(scroll&&isMobileLayout())window.scrollTo({top:0,behavior:'instant'});
  }
  function fitMobilePaper(){
    const paper=$('paper');
    const host=paper?.closest('.preview-column');
    if(!paper||!host||!host.offsetWidth||(!isMobileLayout()&&window.matchMedia('print').matches))return;
    if(isMobileLayout()){
      const usable=Math.max(250,host.clientWidth-2);
      paper.style.zoom=String(Math.max(.28,Math.min(1,usable/794)));
      return;
    }
    paper.style.zoom=String(Math.min(1,Math.max(.45,(host.clientWidth-2)/794)));
  }
  function updateInstallButton(){
    const btn=$('appInstallButton');if(!btn)return;
    if(installed){btn.innerHTML='✓ 설치됨';btn.disabled=true;hideBanner();}
    else{btn.innerHTML='<span aria-hidden="true">＋</span> 앱 설치';btn.disabled=false;}
  }
  function hideBanner(){const banner=$('appInstallBanner');if(banner)banner.classList.add('hidden')}
  function showBannerIfUseful(){
    if(installed||!isMobileLayout())return;
    try{if(sessionStorage.getItem('sk_magic_install_dismissed'))return}catch(e){}
    const banner=$('appInstallBanner');if(banner)banner.classList.remove('hidden');
  }
  function openInstallGuide(){
    const sheet=$('appInstallGuide');const body=$('installGuideInstructions');
    if(!sheet||!body)return;
    if(installed){body.innerHTML='<p>이미 앱으로 설치되어 있어요. 홈 화면이나 앱 목록에서 SK매직 견적 아이콘을 실행하면 됩니다.</p>'}
    else if(isIOS()){
      body.innerHTML=isSafari()?`<p>아이폰은 브라우저 보안 정책 때문에 <strong>한 번 직접 홈 화면에 추가</strong>해야 합니다.</p>
        <ol><li>Safari 아래쪽 또는 위쪽의 <strong>공유</strong> 버튼을 누르세요.</li><li><strong>홈 화면에 추가</strong>를 선택하세요.</li><li>필요하면 <strong>웹 앱으로 열기</strong>를 켜고, <strong>추가</strong>를 누르세요.</li></ol>
        <p class="guide-note">설치 후 SK매직 견적 아이콘을 누르면 일반 앱처럼 실행됩니다.</p>`:
        `<p>아이폰에서는 Safari로 열어 홈 화면에 추가할 수 있습니다.</p>
        <ol><li>Safari에서 현재 견적시스템 주소를 여세요.</li><li><strong>공유 → 홈 화면에 추가</strong>를 선택하세요.</li><li><strong>추가</strong>를 눌러 설치하세요.</li></ol>
        <p class="guide-note">카카오톡 내부 브라우저라면 먼저 Safari에서 링크를 열어주세요.</p>`;
    }else if(/Android/i.test(navigator.userAgent)){
      body.innerHTML=`<p>안드로이드 휴대폰에서는 다음 방법으로 홈 화면에 설치할 수 있습니다.</p>
        <ol><li>Chrome 또는 삼성 인터넷에서 링크를 여세요.</li><li>브라우저의 <strong>⋮ 메뉴</strong>를 누르세요.</li><li><strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 선택하세요.</li></ol>
        <p class="guide-note">설치 가능 여부와 메뉴 이름은 사용하는 브라우저에 따라 다를 수 있습니다.</p>`;
    }else{
      body.innerHTML=`<p>PC에서는 Chrome 또는 Edge에서 다음과 같이 설치할 수 있습니다.</p>
        <ol><li>사이트를 Chrome 또는 Edge로 여세요.</li><li>주소창 오른쪽 <strong>설치 아이콘</strong> 또는 브라우저의 <strong>앱 설치</strong> 메뉴를 선택하세요.</li><li>설치 후 바탕화면·시작 메뉴에서 열고, 필요하면 작업 표시줄에 고정하세요.</li></ol>
        <p class="guide-note">브라우저 정책으로 설치 버튼이 표시되지 않는 경우, '바로가기 만들기' 메뉴를 이용할 수 있습니다.</p>`;
    }
    if(pendingInstallPrompt&&!installed){
      body.insertAdjacentHTML('afterbegin','<p><strong>아래 설치 버튼을 누르면 브라우저의 설치 확인창이 열립니다.</strong></p>');
    }
    const finish=$('appInstallGuideDone');
    if(finish)finish.textContent=pendingInstallPrompt&&!installed?'지금 앱 설치하기':'확인';
    sheet.classList.remove('hidden');
    $('appInstallClose')?.focus();
  }
  function closeInstallGuide(){ $('appInstallGuide')?.classList.add('hidden') }
  async function handleInstallClick(){
    if(installed)return;
    if(pendingInstallPrompt){
      const prompt=pendingInstallPrompt;
      pendingInstallPrompt=null;
      try{
        await prompt.prompt();
        const result=await prompt.userChoice;
        if(result?.outcome==='accepted')hideBanner();
      }catch(e){openInstallGuide()}
    }else openInstallGuide();
  }
  function init(){
    document.querySelectorAll('[data-quote-view]').forEach(btn=>btn.addEventListener('click',()=>updateQuoteView(btn.dataset.quoteView)));
    document.querySelectorAll('.sidebar .nav-btn').forEach(btn=>btn.addEventListener('click',()=>{
      if(btn.dataset.page==='write'&&isMobileLayout()){
        updateQuoteView('editor',false);
        window.scrollTo({top:0,behavior:'instant'});
      }else if(isMobileLayout())window.scrollTo({top:0,behavior:'instant'});
    }));
    $('mobileKakaoShareBtn')?.addEventListener('click',()=>window.SKMagicQuoteShare?.shareQuoteImages('kakao'));
    $('mobileGallerySaveBtn')?.addEventListener('click',()=>window.SKMagicQuoteShare?.shareQuoteImages('photos'));
    $('mobileSmsShareBtn')?.addEventListener('click',()=>window.SKMagicQuoteShare?.shareQuoteImages('sms'));
    $('appInstallButton')?.addEventListener('click',handleInstallClick);
    $('appBannerInstall')?.addEventListener('click',handleInstallClick);
    $('appBannerDismiss')?.addEventListener('click',()=>{
      hideBanner();try{sessionStorage.setItem('sk_magic_install_dismissed','1')}catch(e){}
    });
    $('appInstallClose')?.addEventListener('click',closeInstallGuide);
    $('appInstallGuideDone')?.addEventListener('click',()=>{
      if(!installed&&pendingInstallPrompt){closeInstallGuide();void handleInstallClick()}
      else closeInstallGuide();
    });
    $('appInstallGuide')?.addEventListener('click',e=>{if(e.target.id==='appInstallGuide')closeInstallGuide()});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closeInstallGuide()});
    window.addEventListener('resize',()=>requestAnimationFrame(fitMobilePaper));
    window.addEventListener('orientationchange',()=>requestAnimationFrame(()=>requestAnimationFrame(fitMobilePaper)));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)fitMobilePaper()});
    updateQuoteView('editor',false);
    updateInstallButton();
    showBannerIfUseful();
    if(!installed){
      let seen=false;
      try{seen=localStorage.getItem(introKey)==='1'}catch(e){}
      if(explicitInstall||!seen){
        try{localStorage.setItem(introKey,'1')}catch(e){}
        setTimeout(()=>{if(!installed&&!document.querySelector('dialog[open]'))openInstallGuide()},explicitInstall?300:1100);
      }
    }
    if('serviceWorker'in navigator&&location.protocol==='https:'||('serviceWorker'in navigator&&location.hostname==='localhost')){
      navigator.serviceWorker.register('./service-worker.js',{scope:'./'}).catch(e=>console.warn('PWA 서비스워커 설치 실패',e));
    }
  }
  window.addEventListener('beforeinstallprompt',event=>{
    // Chrome/Edge send this only when installable; keep the decision with user.
    event.preventDefault();pendingInstallPrompt=event;updateInstallButton();
    if(!$('appInstallGuide')?.classList.contains('hidden'))openInstallGuide();
  });
  window.addEventListener('appinstalled',()=>{installed=true;pendingInstallPrompt=null;updateInstallButton();closeInstallGuide()});
  document.addEventListener('DOMContentLoaded',init);
})();
