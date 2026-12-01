const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    await page.addInitScript(()=>{
      const cards=[{id:'example',title:'Preparar revisión',description:'Probar la navegación',label:'',updatedAt:1}];
      const tallColumn=Array.from({length:35},(_,i)=>({...cards[0],id:'extra-'+i,title:'Elemento '+i}));
      const columns=Array.from({length:9},(_,i)=>({id:'col-'+i,name:'Columna '+i,cards:i===0?[...cards,...tallColumn]:[]}));
      const boards=[{id:'one',name:'Proyecto de prueba',description:'Vista de trabajo',color:'#c5e887',columns}];
      localStorage.setItem('dotboard-synthetic-qa',JSON.stringify({workspace:{revision:1,boards},receipts:{}}));
    });
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:800});
      await page.goto('http://127.0.0.1:5179/ui-synthetic.html');
      await page.getByRole('heading',{name:'Proyecto de prueba',exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await page.locator('.kanban').evaluate(el=>el.scrollWidth>el.clientWidth));
      if(width===1280) {
        const board=page.getByRole('region',{name:'Columnas del tablero'});
        const card=page.getByRole('button',{name:'Open card Elemento 12',exact:true});
        await card.scrollIntoViewIfNeeded();
        const box=await card.boundingBox();
        const x=box.x+box.width*0.8, y=box.y+box.height/2;
        const position=()=>board.evaluate(el=>({left:el.scrollLeft,top:window.scrollY}));
        const before=await position();
        assert.ok(before.top>0);
        assert.ok(await board.evaluate(el=>el.getBoundingClientRect().bottom>innerHeight+100));
        await page.mouse.move(x,y);
        await page.mouse.down({button:'middle'});
        assert.equal(await card.evaluate(el=>getComputedStyle(el).cursor),'grabbing');
        await page.mouse.move(x-160,y-65,{steps:8});
        let moved=await position();
        assert.ok(Math.abs(moved.left-before.left-160)<=2);
        assert.ok(Math.abs(moved.top-before.top-65)<=2);
        await page.mouse.move(x-75,y,{steps:4});
        assert.ok(Math.abs((await position()).left-before.left-75)<=2);
        await page.mouse.move(15,y); // Outside the canvas, over the sidebar.
        await page.mouse.up({button:'middle'});
        assert.equal(await board.getAttribute('data-panning'),null);
        moved=await position();
        await page.mouse.move(x,y);
        assert.deepEqual(await position(),moved);
        assert.equal(await page.getByRole('dialog').count(),0);
        assert.equal(await page.evaluate(()=>window.testRequests.some(r=>r.method==='POST')),false);
      }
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
