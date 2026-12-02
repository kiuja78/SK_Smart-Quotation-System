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
  await page.waitForFunction(()=>{
    const image=document.querySelector('#modalImageWrap img');
    return image&&image.complete&&image.naturalWidth>500;
  },undefined,{timeout:45000});
  await page.waitForFunction(()=>window.SKMagicQuoteShare?.files()?.length>0,undefined,{timeout:45000});
  const status=await page.locator('#imageCopyStatus').innerText();
  if(blockedImage)assert.match(status,/제품사진|사진/);
  await page.locator('#closeModal').click();
  const downloadPromise=page.waitForEvent('download',{timeout:50000});
  await page.locator('#savePdfBtn').click();
  const download=await downloadPromise;
  assert.match(download.suggestedFilename(),/\.pdf$/i);
  assert.ok(!fatal,'Browser error: '+fatal);
  await context.close();
  return {blockedImage,pdf:download.suggestedFilename(),imageGenerated:true};
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const blocked of [false,true])console.log('PASS',JSON.stringify(await runTest(browser,blocked)));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
