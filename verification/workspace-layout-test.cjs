const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    await page.addInitScript(()=>{
      const cards=[{id:'example',title:'Preparar revisión',description:'Probar la navegación',label:'',updatedAt:1}];
      const columns=Array.from({length:5},(_,i)=>({id:'col-'+i,name:'Columna '+i,cards:i===0?cards:[]}));
      const boards=[{id:'one',name:'Proyecto de prueba',description:'Vista de trabajo',color:'#c5e887',columns}];
      localStorage.setItem('dotboard-synthetic-qa',JSON.stringify({workspace:{revision:1,boards},receipts:{}}));
    });
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:800});
      await page.goto('http://127.0.0.1:5179/ui-synthetic.html');
      await page.getByRole('heading',{name:'Proyecto de prueba',exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await page.locator('.kanban').evaluate(el=>el.scrollWidth>el.clientWidth));
      await page.getByRole('button',{name:'Open card Preparar revisión'}).click();
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      if(await page.getByRole('dialog').isVisible())await page.keyboard.press('Escape');
      if(width===390){
        await page.getByRole('button',{name:'Show sidebar'}).click();
        await page.getByRole('navigation',{name:'Boards'}).getByRole('button',{name:/Proyecto de prueba/}).click();
        assert.ok(await page.getByRole('button',{name:'Show sidebar'}).isVisible());
      }
      const theme=page.getByRole('button',{name:/Switch to (dark|light) mode/});
      await theme.click();
      await page.waitForFunction(()=>['dark','light'].includes(document.documentElement.dataset.theme));
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
