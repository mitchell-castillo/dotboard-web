const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    const origin='http://127.0.0.1:5179';
    const {LOCAL_API_BASE}=await import('../frontend-auth/internal-session-transport.mjs');
    const workspace={revision:3,boards:[{id:'board',name:'Proyecto de prueba',description:'',color:'#bbbbbb',columns:[]}]};
    let saved='', verified=false;
    await page.route('**/*', async route=>{
      const req=route.request(), url=req.url();
      if(url===origin+'/dotboard-config.json')return route.fulfill({json:{provider:'internal',apiBaseUrl:LOCAL_API_BASE}});
      if(url.startsWith(LOCAL_API_BASE+'/')){
        let data={},status=200;
        const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'POST, GET, OPTIONS','access-control-allow-headers':'content-type, x-dotboard-session, x-csrf-token'};
        if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
        const body=req.method()==='POST' && req.postData() ? req.postDataJSON() : {};
        const read={authenticated:true,actorKind:'dot',access:'read-only',workspace};
        if(url.endsWith('/auth/login')){
          if(body.username==='dot'&&body.password===saved)data=read;
          else if(body.username==='owner')data={authenticated:true,actorKind:'user',sessionToken:'A'.repeat(43),csrfToken:'B'.repeat(43)};
          else status=401;
        }else if(url.endsWith('/auth/dot-reader')){
          assert.equal(req.headers()['x-csrf-token'],'B'.repeat(43));
          assert.match(body.password,/^[0-9a-f]{48}$/);
          saved=body.password;status=201;
        }else if(url.endsWith('/dot/boards')){
          assert.equal(body.password,saved);assert.equal(body.username,'dot');verified=true;data=read;
        }else if(url.endsWith('/local/workspace'))data={workspace};
        else if(!url.endsWith('/auth/logout'))status=404;
        return route.fulfill({status,json:data,headers:cors});
      }
      return new URL(url).origin===origin?route.continue():route.abort();
    });
    async function login(name,password){
      await page.getByLabel('Usuario',{exact:true}).fill(name);
      await page.getByLabel('Contraseña',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Entrar',exact:true}).click();
    }
    await page.goto(origin+'/app.html');
    await login('owner','fixture-password');
    await page.getByRole('button',{name:'Cuenta',exact:true}).click();
    await page.getByRole('button',{name:'Crear acceso de dot'}).click();
    await page.getByText('Lectura comprobada · 1 tablero').waitFor();
    assert.ok(verified);
    assert.equal(await page.getByLabel('Contraseña',{exact:true}).getAttribute('type'),'password');
    await page.getByRole('button',{name:'Cerrar sesión'}).click();
    await login('dot',saved);
    await page.getByText('Solo lectura',{exact:true}).waitFor();
    await page.getByRole('heading',{name:'Proyecto de prueba'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Cuenta',exact:true}).count(),0);
    await page.getByRole('button',{name:'Salir'}).click();
    await page.getByRole('button',{name:'Entrar'}).waitFor();
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
