import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build } from 'esbuild';
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({bundle:true,write:false,format:'iife',jsx:'automatic',
    stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import React, {useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import NotifyModal from './client/src/components/NotifyModal';
      const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
      function App(){const [open,setOpen]=useState(false);return <><button id="opener" onClick={()=>setOpen(true)}>Launch list</button><button id="background">Background action</button>{open&&<NotifyModal courseCode="course-launch-list" courseTitle="New Echelon courses" onClose={()=>setOpen(false)}/>}</>;}
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><App/></QueryClientProvider>);
    `},alias:{'@':`${process.cwd()}/client/src`,'@shared':`${process.cwd()}/shared`},
    plugins:[{name:'isolated-launch-list',setup(builder){
      builder.onResolve({filter:/^@\/lib\/trpc$/},args=>({path:args.path,namespace:'fixture'}));
      builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',resolveDir:process.cwd(),contents:`
        import {useMutation} from '@tanstack/react-query';
        export const trpc={waitlist:{join:{useMutation:options=>useMutation({...options,mutationFn:async input=>{
          window.__calls.push(input);
          if(window.__mode==='error')throw new Error('Synthetic capture failed');
          if(window.__mode==='pending')await new Promise(resolve=>{window.__resolve=resolve;});
          return {success:true,alreadyRegistered:window.__mode==='duplicate'};
        }})}}};
      `}));
    }}]});
  script=result.outputFiles[0].text;browser=await chromium.launch({headless:true});
},30000);
afterAll(async()=>{await browser?.close();});
async function fixture(run:(page:Page)=>Promise<void>,mode='success',viewport={width:390,height:844}){
  const page=await browser.newPage({viewport});page.setDefaultTimeout(3000);
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.request().isNavigationRequest()&&new URL(route.request().url()).hostname==='launch.fixture.invalid'
    ?route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><style>*,::before,::after{box-sizing:border-box}body{margin:0}</style></head><body><div id="root"></div></body></html>'})
    :route.abort('blockedbyclient'));
  try{
    await page.goto('https://launch.fixture.invalid/');
    await page.evaluate(mode=>{(window as any).__mode=mode;(window as any).__calls=[];},mode);
    await page.addScriptTag({content:script});await page.getByRole('button',{name:'Launch list',exact:true}).click();
    await page.getByRole('heading',{name:'Notify me when available',exact:true}).waitFor();
    await run(page);expect(errors).toEqual([]);
  }finally{await page.close();}
}
const calls=(page:Page)=>page.evaluate(()=>(window as any).__calls);
async function submit(page:Page){await page.locator('input[type=email]').fill('operator@echelon.test');await page.getByRole('button',{name:'Notify Me →',exact:true}).click();}
describe('NotifyModal actual browser keyboard and capture boundaries',()=>{
  it('announces a named modal with an associated email field and description',async()=>fixture(async page=>{
    const dialog=page.getByRole('dialog',{name:'Notify me when available',exact:true});await dialog.waitFor();
    expect(await dialog.getAttribute('aria-modal')).toBe('true');
    expect(await dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(await page.getByRole('textbox',{name:'Email address',exact:true}).count()).toBe(1);
    expect(await calls(page)).toEqual([]);
  }));
  it('Escape closes without capturing and restores the real launch button',async()=>fixture(async page=>{
    await page.keyboard.press('Escape');await page.getByRole('heading',{name:'Notify me when available'}).waitFor({state:'detached'});
    await expect.poll(()=>page.locator('#opener').evaluate(el=>el===document.activeElement)).toBe(true);expect(await calls(page)).toEqual([]);
  }));
  it('traps forward and backward keyboard focus away from background actions',async()=>fixture(async page=>{
    for(const key of [...Array(8).fill('Tab'),...Array(8).fill('Shift+Tab')]){
      await page.keyboard.press(key);
      expect(await page.evaluate(()=>!!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    }
    expect(await calls(page)).toEqual([]);
  }));
  it('clicking the visible email label focuses its input',async()=>fixture(async page=>{
    await page.getByRole('button',{name:'Cancel',exact:true}).focus();await page.getByText('Email address',{exact:true}).click();
    expect(await page.locator('input[type=email]').evaluate(el=>el===document.activeElement)).toBe(true);
  }));
  it('Cancel closes without capture and restores opener focus',async()=>fixture(async page=>{
    await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('heading',{name:'Notify me when available'}).waitFor({state:'detached'});
    await expect.poll(()=>page.locator('#opener').evaluate(el=>el===document.activeElement)).toBe(true);expect(await calls(page)).toEqual([]);
  }));
  it('outside click closes without capture and restores opener focus',async()=>fixture(async page=>{
    await page.mouse.click(4,4);await page.getByRole('heading',{name:'Notify me when available'}).waitFor({state:'detached'});
    await expect.poll(()=>page.locator('#opener').evaluate(el=>el===document.activeElement)).toBe(true);expect(await calls(page)).toEqual([]);
  }));
  it('invalid blank input preserves form and never invokes capture',async()=>fixture(async page=>{
    await page.getByRole('button',{name:'Notify Me →',exact:true}).click();
    await page.getByText('Please enter your email address.',{exact:true}).waitFor();expect(await calls(page)).toEqual([]);
  }));
  it.each(['success','duplicate'])('deliberate %s submit retains exact payload and names the result',async mode=>fixture(async page=>{
    await submit(page);const heading=mode==='duplicate'?'Already on the list!':"You're on the list!";
    await page.getByRole('dialog',{name:heading,exact:true}).waitFor();
    expect(await calls(page)).toEqual([{email:'operator@echelon.test',courseCode:'course-launch-list',courseTitle:'New Echelon courses'}]);
    await page.getByRole('button',{name:'Done',exact:true}).click();
    await page.getByRole('heading',{name:heading}).waitFor({state:'detached'});
    await expect.poll(()=>page.locator('#opener').evaluate(el=>el===document.activeElement)).toBe(true);
  },mode));
  it('a capture error stays in the form and does not automatically retry',async()=>fixture(async page=>{
    await submit(page);await page.getByText('Synthetic capture failed',{exact:true}).waitFor();expect((await calls(page)).length).toBe(1);
    expect(await page.locator('input[type=email]').inputValue()).toBe('operator@echelon.test');
  },'error'));
  it('pending capture disables the submit control without a second mutation',async()=>fixture(async page=>{
    await submit(page);const button=page.getByRole('button',{name:'Sending…',exact:true});await button.waitFor();expect(await button.isDisabled()).toBe(true);
    expect((await calls(page)).length).toBe(1);await page.evaluate(()=>(window as any).__resolve());await page.getByRole('heading',{name:"You're on the list!",exact:true}).waitFor();
  },'pending'));
  it('keeps enabled keyboard focus inside the dialog while a clicked submit is pending',async()=>fixture(async page=>{
    await submit(page);await page.getByRole('button',{name:'Sending…',exact:true}).waitFor();
    expect(await page.evaluate(()=>!!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    for(const key of ['Shift+Tab','Tab','Tab','Shift+Tab']){
      await page.keyboard.press(key);
      expect(await page.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')&&!(document.activeElement as HTMLButtonElement)?.disabled)).toBe(true);
    }
    expect((await calls(page)).length).toBe(1);await page.evaluate(()=>(window as any).__resolve());
  },'pending'));
  it.each(['success','duplicate'])('supports immediate reverse keyboard traversal in the %s result',async mode=>fixture(async page=>{
    await submit(page);await page.getByRole('dialog',{name:mode==='duplicate'?'Already on the list!':"You're on the list!",exact:true}).waitFor();
    await page.keyboard.press('Shift+Tab');
    expect(await page.getByRole('button',{name:'Done',exact:true}).evaluate(el=>el===document.activeElement)).toBe(true);
    await page.keyboard.press('Tab');
    expect(await page.getByRole('button',{name:'Done',exact:true}).evaluate(el=>el===document.activeElement)).toBe(true);
    expect((await calls(page)).length).toBe(1);
  },mode));
  it('does not announce a valid email as invalid when capture fails',async()=>fixture(async page=>{
    await submit(page);await page.getByText('Synthetic capture failed',{exact:true}).waitFor();
    expect(await page.getByRole('textbox',{name:'Email address',exact:true}).getAttribute('aria-invalid')).toBe('false');
    expect(await page.getByRole('alert').textContent()).toBe('Synthetic capture failed');expect((await calls(page)).length).toBe(1);
  },'error'));
  it('preserves an IME draft when composition ends just before its cancelling Escape',async()=>fixture(async page=>{
    const input=page.getByRole('textbox',{name:'Email address',exact:true});await input.fill('operator@echelon.test');
    await input.evaluate(el=>{
      el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
      el.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
    });
    expect(await page.getByRole('dialog',{name:'Notify me when available',exact:true}).count()).toBe(1);
    expect(await input.inputValue()).toBe('operator@echelon.test');expect(await calls(page)).toEqual([]);
    await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});expect(await calls(page)).toEqual([]);
  }));
  it.each([{width:320,height:640},{width:390,height:844},{width:1440,height:900}])('keeps the form inside $width x $height bounds',async viewport=>fixture(async page=>{
    const dialog=page.getByRole('dialog');await dialog.waitFor();const bounds=await dialog.boundingBox();expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(viewport.width);
    const email=page.locator('input[type=email]');await email.scrollIntoViewIfNeeded();expect(await email.isVisible()).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  },'success',viewport));
});
