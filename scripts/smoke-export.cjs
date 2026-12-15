/* Smoke test for local original-photo export and CORS-denied photo fallback. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

const origin='http://127.0.0.1:8765';
async function runTest(browser,blockedImage){
  const context=await browser.newContext({viewport:{width:1280,height:960},acceptDownloads:true});
  await context.addInitScript(({origin,blockedImage})=>{
    const quotedImage=blockedImage?'https://not-permitted.example.invalid/blocked-product.jpg':origin+'/assets/skmagic_logo_fitted.png';
    const features=['직수 정수','안전한 온수','상태 표시','편리한 터치 조작','공간 활용','세척 편리'];
    localStorage.setItem('sk_quote_admin_v1',JSON.stringify({
      form:{
        customer:'테스트 고객',date:'2026-12-02',
        manager:'테스트 담당자',phone:'010-0000-0000',
        month:'2026-11',showMonthly:true,showCommit:true,showImages:true,showDetails:true
      },
      quotes:[{
        id:'sample-export-test',month:'2026-11',apiId:'smoke-model',model:'TEST-001',
        title:'정수기 출력 검증',category:'정수기',
        image:quotedImage, gallery:[],
        spec:'냉수 3.0L · 온수 3.5L · 정수 6.0L',
        features:'UV 살균 · 편리한 위생 관리',
        featureCustom:features,
        normalPrice:35900,monthly:25900,basePrice:25900,qty:1,
        months:60,years:5,management:'방문형',cycle:'4개월'
      }]
    }));
  },{origin,blockedImage});
  const page=await context.newPage();
  let fatal='';
  page.on('pageerror',e=>fatal=String(e));
  page.on('dialog',async d=>{fatal=d.message();await d.dismiss();});
  await page.route('https://kiuja78.github.io/skmagic-product-info/**',route=>route.abort('failed'));
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#paper .paper-page',{timeout:15000});
  await page.locator('#openImageBtn').click();
  if(blockedImage){
    await page.waitForFunction(()=>/제품.*사진.*준비|제품.*사진.*불러|제품 원본 사진/.test(document.querySelector('#modalImageWrap')?.textContent||''),undefined,{timeout:45000});
    assert.equal(await page.locator('#modalImageWrap img').count(),0,'Do not export with missing original photo');
    await page.locator('#closeModal').click();
    // A silent, photo-free PDF download is no longer accepted.
    const dialog=page.waitForEvent('dialog',{timeout:45000});
    await page.locator('#savePdfBtn').click();
    const d=await dialog;
    assert.match(d.message(),/제품.*사진/);
    // The shared dialog handler above dismisses the alert.
    await context.close();
    return {blockedImage,rejectedMissingPhoto:true};
  }
  await page.waitForFunction(()=>{
    const image=document.querySelector('#modalImageWrap img');
    return image&&image.complete&&image.naturalWidth>500;
  },undefined,{timeout:45000});
  await page.waitForFunction(()=>window.SKMagicQuoteShare?.files()?.length>0,undefined,{timeout:45000});
  // The PDF and shared PNG are built from the same canvas. Confirm a real
  // original image contributes visible (red SK logo) pixels below the header.
  const photoChecks=await page.evaluate(async()=>{
    const files=window.SKMagicQuoteShare.files();
    const pages=[...document.querySelectorAll('#paper .paper-page')];
    const out=[];
    for(let pageIndex=0;pageIndex<files.length;pageIndex++){
      const source=pages[pageIndex],holder=source?.querySelector('.detail-photo');
      const row={page:pageIndex+1,hasHolder:!!holder};
      if(!source||!holder){out.push(row);continue;}
      const img=await createImageBitmap(files[pageIndex]);
      const base=source.getBoundingClientRect(),region=holder.getBoundingClientRect();
      const xRatio=img.width/base.width,yRatio=img.height/base.height;
      const x0=Math.max(0,Math.floor((region.left-base.left)*xRatio));
      const x1=Math.min(img.width,Math.ceil((region.right-base.left)*xRatio));
      const y0=Math.max(0,Math.floor((region.top-base.top)*yRatio));
      const y1=Math.min(img.height,Math.ceil((region.bottom-base.top)*yRatio));
      const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
      const {data,width}=ctx.getImageData(0,0,canvas.width,canvas.height);
      let red=0;
      for(let y=y0;y<y1;y+=2){
        for(let x=x0;x<x1;x+=2){
          const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
          if(r>130&&r>g*1.35&&r>b*1.35)red++;
        }
      }
      out.push({...row,red,rect:[x0,y0,x1,y1],image:[img.width,img.height]});
    }
    return out;
  });
  console.log('PHOTO_CHECKS',JSON.stringify(photoChecks));
  console.log('PHOTO_DEBUG_HISTORY',JSON.stringify(await page.evaluate(()=>window.__skQuotePhotoDebugHistory||null)));
  assert.ok(photoChecks.some(x=>x.hasHolder),'No product photo holder in quote export.');
  for(const check of photoChecks.filter(x=>x.hasHolder)){
    assert.ok(check.red>12,'Product photo pixels missing on '+check.page+': '+JSON.stringify(photoChecks));
  }
  await page.locator('#closeModal').click();
  const downloadPromise=page.waitForEvent('download',{timeout:50000});
  await page.locator('#savePdfBtn').click();
  const download=await downloadPromise;
  assert.match(download.suggestedFilename(),/\.pdf$/i);
  assert.ok(!fatal,'Browser error: '+fatal);
  await context.close();
  return {blockedImage,pdf:download.suggestedFilename(),imageAndPixelsVerified:true};
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const blocked of [false,true])console.log('PASS',JSON.stringify(await runTest(browser,blocked)));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
