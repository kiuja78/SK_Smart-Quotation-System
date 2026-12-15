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
  const photoCheck=await page.evaluate(async()=>{
    const file=window.SKMagicQuoteShare.files()[0];
    const image=await createImageBitmap(file);
    const source=document.querySelector('#paper .paper-page');
    const holder=source?.querySelector('.detail-photo');
    if(!source||!holder)return {hasPhoto:false,error:'Missing quote photo holder'};
    const base=source.getBoundingClientRect(),region=holder.getBoundingClientRect();
    const xRatio=image.width/base.width,yRatio=image.height/base.height;
    const x0=Math.max(0,Math.floor((region.left-base.left)*xRatio));
    const x1=Math.min(image.width,Math.ceil((region.right-base.left)*xRatio));
    const y0=Math.max(0,Math.floor((region.top-base.top)*yRatio));
    const y1=Math.min(image.height,Math.ceil((region.bottom-base.top)*yRatio));
    const canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const {data,width}=ctx.getImageData(0,0,canvas.width,canvas.height);
    let red=0,nonwhite=0;
    for(let y=y0;y<y1;y++){
      for(let x=x0;x<x1;x++){
        const i=(y*width+x)*4;
        const r=data[i],g=data[i+1],b=data[i+2];
        if(r>130&&r>g*1.35&&r>b*1.35)red++;
        if(Math.min(r,g,b)<190)nonwhite++;
      }
    }
    const bins=Array.from({length:12},()=>0),nonWhiteBins=Array.from({length:12},()=>0);
    for(let y=0;y<image.height;y+=2){
      for(let x=Math.floor(image.width*.02);x<Math.floor(image.width*.43);x+=2){
        const i=(y*width+x)*4;
        const r=data[i],g=data[i+1],b=data[i+2];
        if(r>130&&r>g*1.35&&r>b*1.35)bins[Math.min(11,Math.floor(y/image.height*12))]++;
        if(Math.min(r,g,b)<190)nonWhiteBins[Math.min(11,Math.floor(y/image.height*12))]++;
      }
    }
    return {hasPhoto:red>15,red,nonwhite,rect:[x0,y0,x1,y1],page:[image.width,image.height],bins,nonWhiteBins};
  });
  console.log('PHOTO_CHECK',JSON.stringify(photoCheck));
  console.log('PHOTO_DEBUG',JSON.stringify(await page.evaluate(()=>window.__skQuotePhotoDebug||null)));
  assert.ok(photoCheck.hasPhoto,'Saved PNG must include product-image pixels in the correct card: '+JSON.stringify(photoCheck));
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
