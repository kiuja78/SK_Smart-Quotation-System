const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const quote=(id,model,title,spec,features,normal,monthly)=>({
  id,month:'2026-12',apiId:id,model,title,category:'정수기',
  image:'http://127.0.0.1:8765/assets/skmagic_logo_fitted.png',gallery:[],
  spec,features,normalPrice:normal,monthly,basePrice:monthly,qty:1,
  months:72,years:6,management:'방문형',cycle:'4개월',customerType:'신규',promo:null,promoOn:false
});
const seed={
 form:{customer:'테스트 거래처',date:'2026-12-16',manager:'테스트 담당자',phone:'010-0000-0000',month:'2026-12',
 showExisting:true,existingModel:'OLD-123',existingMonths:'60',existingUsePeriod:'36개월',existingRental:'25900',
 showMonthly:false,showCommit:false,showImages:true,showDetails:true},
 quotes:[
  quote('b700','WPU-B700F (NANO)','SK매직 뉴그랜드 정수기',
   '냉수 3.0L / 온수 3.5L / 정수 6.0L / 255(W) × 520(D) × 1,145(H) mm',
   '25.5cm 슬림 폭, 레버식 연속 출수 / 트레이 간편분리 세척 / 22.5cm 출수 높이 / 쉽게 사용할 수 있는 다이얼 / 간편한 조작',36900,24900),
  quote('tdf104','WPU-TDF104','SK매직 뉴슬림 플러스 정수기 (UF · 스탠드형)',
   '화이트 · UF 필터 · 방문관리 4개월 · 냉수/온수/정수 · 255(W) × 520(D) × 1,145(H) mm',
   '냉온정수기, 뉴슬림 플러스, 방문관리 4개월, 스테인리스 저수조',23900,16900)
 ]
};
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:1450,height:980},acceptDownloads:true});
  await ctx.addInitScript(data=>localStorage.setItem('sk_quote_admin_v1',JSON.stringify(data)),seed);
  const page=await ctx.newPage();
  let fatal='';page.on('pageerror',err=>fatal=String(err));
  await page.route('https://kiuja78.github.io/skmagic-product-info/**',route=>route.abort());
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
   const p=document.querySelector('#paper');return p?.dataset.paginationStatus==='complete'&&document.querySelectorAll('.sq-card-efficient').length===2;
  },{},{timeout:30000});
  const metrics=await page.evaluate(()=>{
   const pages=[...document.querySelectorAll('#paper .paper-page')];
   return {pages:pages.length,complete:document.querySelector('#paper')?.dataset.paginationStatus,
    facts:[...document.querySelectorAll('#paper .sq-card-efficient')].map(x=>[...x.querySelectorAll('.sq-fact-key')].map(y=>y.textContent.trim())),
    featureTexts:[...document.querySelectorAll('#paper .sq-feature:not(.sq-feature-empty) span:last-child')].map(x=>x.textContent.trim()),
    footerOverlap:pages.some(p=>{
      const foot=p.querySelector('.paper-footer');if(!foot)return false;
      const y=foot.getBoundingClientRect().top;
      return [...p.querySelectorAll('.sq-feature,.sq-card,.sq-feature-flow')].some(el=>el.getBoundingClientRect().bottom>y-5);
    }),
    externalProductImages:document.querySelectorAll('#paper .paper-page img.original-product-image:not(.detail-photo img)').length
   };
  });
  assert.equal(metrics.complete,'complete');
  assert.ok(metrics.pages>=1&&metrics.pages<=3,'Unexpected page count: '+metrics.pages);
  assert.equal(metrics.footerOverlap,false,'Product features overlap quote footer');
  assert.equal(metrics.externalProductImages,0);
  assert.equal(metrics.facts.length,2);
  for(const set of metrics.facts)assert.deepEqual(set,['용량 · 저장량','관리조건','제품사이즈','주요기능']);
  assert.ok(metrics.featureTexts.some(s=>s.includes('스테인리스 저수조')),'Source benefits lost after comma-separated management info');
  assert.ok(metrics.featureTexts.some(s=>s.includes('슬림한 디자인')),'Verified empty-source feature missing');
  const origin=page.locator('[data-index="0"] .sq-basics-editor');
  await origin.evaluate(el=>{el.open=true});
  await page.locator('[data-index="0"] [data-basic-field="size"]').fill('255(W) × 520(D) × 1,145(H) mm');
  await page.locator('[data-index="0"] [data-basic-save="0"]').click();
  await page.waitForTimeout(380);
  assert.ok((await page.locator('.sq-card-efficient').first().innerText()).includes('255(W) × 520(D) × 1,145(H) mm'));
  assert.ok(!fatal,fatal);
  fs.mkdirSync('/tmp/skmagic-layout-previews',{recursive:true});
  for(let i=0;i<Math.min(metrics.pages,3);i++){
   await page.locator('#paper .paper-page').nth(i).screenshot({path:`/tmp/skmagic-layout-previews/page-${i+1}.png`});
  }
  console.log('PASS',JSON.stringify(metrics));
  await ctx.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
