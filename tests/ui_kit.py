from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json,mimetypes
root=Path(__file__).resolve().parents[1]
results=[]; errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':800})
    page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    page.route('https://salonpos.test/**',lambda r:r.fulfill(body=(root/r.request.url.split('https://salonpos.test/')[1]).read_bytes(),content_type=mimetypes.guess_type(r.request.url)[0] or 'application/octet-stream',headers={'Access-Control-Allow-Origin':'*'}))
    page.on('pageerror',lambda e:errors.append(str(e)))
    def load(file):
        page.set_content((root/file).read_text().replace('<head>','<head><base href="https://salonpos.test/">'),wait_until='domcontentloaded');page.locator('.kit-heading h1').wait_for()
    def tab(t):page.locator(f'[data-kit-tab="{t}"]').click()
    def click(a):page.locator(f'[data-a="{a}"]:visible').first.click()
    def check(name,fn):fn();results.append(name);print('PASS',name,flush=True)
    load('ui-kit.html')
    def actions():
        expect(page.locator('[data-a=quantity-minus]')).to_be_disabled();click('quantity-plus');expect(page.locator('#kit-total')).to_have_text('Rp130.000');click('quantity-minus');expect(page.locator('#kit-total')).to_have_text('Rp65.000');click('demo');expect(page.locator('.toast')).to_be_visible();click('dismiss-toast');expect(page.locator('.toast')).to_have_count(0)
        expect(page.locator('.status.success').first).to_have_css('background-color','rgb(234, 243, 236)')
        expect(page.locator('.status.warning')).to_have_css('color','rgb(141, 96, 24)');expect(page.locator('.status.error')).to_have_css('color','rgb(163, 63, 53)')
    check('Shared buttons, quantity stepper, status and dismissible toast',actions)
    def form():
        tab('Form');f=page.locator('#item');expect(f.locator('.commission-custom')).to_be_hidden();f.locator('[name=name]').fill('Draft radio test');f.locator('[name=commissionMode][value=custom]').check();expect(f.locator('.commission-custom')).to_be_visible();f.locator('[name=ctype]').select_option('fixed');f.locator('[name=rate]').fill('10000');f.locator('[name=commissionMode][value=default]').check();expect(f.locator('[name=rate]')).to_be_disabled();f.locator('[name=commissionMode][value=custom]').check();expect(f.locator('[name=rate]')).to_have_value('10000');expect(f.locator('[name=name]')).to_have_value('Draft radio test');f.locator('button[type=submit]').click();expect(f.locator('[data-error=price]')).not_to_be_empty();expect(f.locator('[name=name]')).to_have_value('Draft radio test')
        date=page.locator('#kit-form');date.locator('button[type=submit]').click();expect(date.locator('[data-error=date]')).to_have_text('Tanggal wajib diisi.');date.locator('[name=date]').fill('2026-12-14');date.locator('button[type=submit]').click();expect(page.locator('#kit-toast .toast')).to_be_visible()
    check('Actual catalog form, conditional radio fields, draft retention and date field',form)
    def data():
        tab('Data');expect(page.locator('#kit-catalog .stat strong')).to_have_text(['6','2','2']);page.locator('#q').fill('Tonic');expect(page.locator('#kit-catalog .foot')).to_have_text('1 produk');page.locator('#q').fill('');page.locator('[data-a=state][data-v=loading]').click();expect(page.locator('#kit-state [aria-busy=true]')).to_be_visible();page.locator('[data-a=state][data-v=empty]').click();expect(page.locator('#kit-state')).to_contain_text('Tidak ada hasil');page.locator('[data-a=state][data-v=error]').click();expect(page.locator('#kit-state')).to_contain_text('Data gagal dimuat');click('reset-state');expect(page.locator('#kit-state')).to_contain_text('Data tersedia');expect(page.locator('[data-a=page-prev]')).to_be_disabled();click('page-next');click('page-next');expect(page.locator('[data-a=page-next]')).to_be_disabled();expect(page.locator('#kit-pagination')).to_contain_text('3 / 3')
    check('Actual catalog data, filter, loading/empty/error retry and pagination',data)
    def feedback():
        tab('Feedback');colors={'success':'rgb(57, 115, 77)','warning':'rgb(141, 96, 24)','error':'rgb(163, 63, 53)','info':'rgb(53, 102, 168)'}
        for kind,color in colors.items():
            expect(page.locator(f'.notice.{kind} .notice-title')).to_have_css('color',color);expect(page.locator(f'.notice.{kind} .notice-description')).to_have_css('color','rgb(69, 69, 77)');expect(page.locator(f'.notice.{kind} svg')).to_have_css('color',color)
        click('confirm');expect(page.locator('dialog')).to_be_visible();page.keyboard.press('Escape');expect(page.locator('dialog')).to_have_count(0);expect(page.locator('[data-a=confirm]')).to_be_focused();click('confirm');page.locator('dialog button[value=confirm]').click();expect(page.locator('#kit-toast')).to_contain_text('dinonaktifkan');click('selection');page.locator('dialog button[value=restock]').click();expect(page.locator('#kit-toast')).to_contain_text('Restock')
    check('All four semantic notification titles/icons, neutral descriptions, confirm/cancel and selection',feedback)
    def responsive():
        for w,h in [(1280,800),(820,1180),(390,844),(320,640)]:
            page.set_viewport_size({'width':w,'height':h});tab('Form');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');grid=page.locator('#item .identity-fields');cols=grid.evaluate('e=>getComputedStyle(e).gridTemplateColumns.split(" ").length');assert cols==(1 if w<768 else 2),(w,cols);assert page.locator('#item [name=name]').evaluate('e=>e.offsetHeight')>=(48 if w<768 else 44);tab('Data');expect(page.locator('#kit-catalog .mobile-data' if w<768 else '#kit-catalog .desktop-data')).to_be_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');tab('Feedback');click('selection');expect(page.locator('.sheet-handle')).to_be_visible() if w<768 else expect(page.locator('.sheet-handle')).to_be_hidden();page.keyboard.press('Escape')
    check('Four viewport sizes, field layout, touch targets, responsive data and selection',responsive)
    page.set_viewport_size({'width':390,'height':844});load('ui-kit-preview.html');tab('Feedback');expect(page.locator('.notice.success .notice-title')).to_have_text('Berhasil');page.screenshot(path=str(root/'tests'/'kit-phone-feedback.png'),full_page=True);tab('Form');page.screenshot(path=str(root/'tests'/'kit-phone-form.png'),full_page=True);page.set_viewport_size({'width':1280,'height':800});tab('Aksi');page.screenshot(path=str(root/'tests'/'kit-tablet-actions.png'),full_page=True);results.append('Standalone UI Kit generated from shared source')
    assert not errors,errors
    browser.close()
print(json.dumps({'passed':len(results),'tests':results,'runtime_errors':errors},ensure_ascii=False,indent=2))
