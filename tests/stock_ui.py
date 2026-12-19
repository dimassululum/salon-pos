from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json, mimetypes, os

root = Path(__file__).resolve().parents[1]
results = []
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1280,'height':800},timezone_id='Asia/Jakarta')
    page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    page.route('https://salonpos.test/**',lambda r:r.fulfill(body=(root/r.request.url.split('https://salonpos.test/')[1]).read_bytes(),content_type=mimetypes.guess_type(r.request.url)[0] or 'application/octet-stream',headers={'Access-Control-Allow-Origin':'*'}))
    page.on('pageerror',lambda e:errors.append(str(e)))
    def load(file):
        page.set_content((root/file).read_text().replace('<head>','<head><base href="https://salonpos.test/">'),wait_until='domcontentloaded')
        expect(page.locator('h1')).to_have_text('Layanan & Produk')
    def click(a):
        page.locator(f'[data-a="{a}"]:visible').first.click()
    def field(name):
        return page.locator(f'#stock-form [name="{name}"]')
    def nav(target):
        if page.locator('#side [data-nav=stock]').is_visible():
            if not page.locator(f'.subnav [data-nav={target}]').is_visible():
                page.locator('#side [data-nav=stock]').click()
            if page.locator('dialog').is_visible():
                page.locator(f'dialog button[value={target}]').click()
            else: page.locator(f'.subnav [data-nav={target}]').click()
        else:
            page.locator('#bottom [data-nav=stock]').click()
            page.locator(f'dialog button[value={target}]').click()
    def pick(*ids):
        click('stk-pick')
        for i in ids: page.locator(f'dialog input[type=checkbox][value="{i}"]').check()
        page.locator('[data-picker-confirm]').click()
    def save():
        page.locator('#stock-form button[type=submit]').click()
    def detail(t):
        page.locator(f'.icon-action[data-a=stk-detail][data-id="{t}"]:visible').click()
    def text(sel,s):
        expect(page.locator(sel)).to_contain_text(s)
    def check(name,fn):
        fn(); results.append(name); print('PASS',name,flush=True)
    load('index.html')
    def restock():
        nav('restock');expect(page.locator('h1')).to_have_text('Restock');text('#stock-rows','Tidak ada transaksi')
        click('stk-add');save();text('#stock-errors','minimal satu produk')
        click('stk-pick');expect(page.locator('dialog input[value="17"]')).to_have_count(0)
        page.locator('dialog input[value="11"]').check()
        page.locator('[data-picker-search]').fill('Shampoo')
        page.locator('dialog input[value="13"]').check()
        page.locator('[data-picker-confirm]').click()
        expect(field('qty_11')).to_have_value('1');expect(field('price_11')).to_have_value('')
        field('qty_11').fill('10');field('price_11').fill('45000')
        field('qty_13').fill('12');page.locator('[data-a=stk-mode][data-id="13"][data-mode=total]').click()
        field('price_13').fill('200000');text('#stock-summary','Rp650.000')
        page.locator('[data-a=stk-mode][data-id="13"][data-mode=unit]').click()
        expect(field('price_13')).to_have_value('')
        page.locator('[data-a=stk-mode][data-id="13"][data-mode=total]').click();field('price_13').fill('200000')
        save();expect(page.locator('h1')).to_have_text('Detail Restock')
        text('.stock-detail','RST-000001');text('.stock-detail','Rp650.000');text('.stock-detail','10 → 20')
        click('stk-back');page.locator('#stock-search').fill('Shampoo');text('.foot','1 transaksi')
        page.locator('#stock-search').fill('nonexistent');text('#stock-rows','Tidak ada transaksi');click('stk-reset')
        expect(page.locator('#stock-period')).to_have_value('all')
        page.locator('#side [data-nav=catalog]').click()
        row=page.locator('tr').filter(has_text='Pomade Matte')
        expect(row).to_contain_text('Rp42.500');expect(row).to_contain_text('20')
        page.locator('.icon-action[data-a=detail][data-id="11"]:visible').click()
        text('.desktop-data','RST-000001');click('list')
    check('Restock multi-item, picker search, exact total, WAC and catalogue',restock)
    def usage():
        nav('usage');click('stk-add');click('stk-pick')
        expect(page.locator('dialog input[value="14"]')).to_have_count(0)
        expect(page.locator('dialog input[value="17"]')).to_be_visible()
        page.locator('dialog input[value="11"]').check();page.locator('dialog input[value="17"]').check();page.locator('[data-picker-confirm]').click()
        field('qty_11').fill('21');text('[data-error=qty_11]','melebihi stok');save();expect(page.locator('#stock-form')).to_be_visible()
        field('qty_11').fill('3');field('qty_17').fill('8')
        text('[data-live="17"]','Stok akan habis');expect(page.locator('[data-remain="17"]')).to_have_value('0')
        save();text('.stock-detail','OPS-000002');text('.stock-detail','Rp383.500')
        nav('restock');detail('RST-000001');click('stk-void');text('dialog','Transaksi tidak dapat dibatalkan');page.locator('dialog button[value=confirm]').click()
        nav('usage');detail('OPS-000002');click('stk-void');expect(page.locator('[data-reason-confirm]')).to_be_disabled()
        page.locator('#void-reason').fill('Salah input');page.locator('[data-reason-confirm]').click();text('.stock-detail','Dibatalkan')
        expect(page.locator('[data-a=stk-void]')).to_have_count(0)
    check('Usage eligibility, oversell, warning, cost snapshot and void',usage)
    def adjustment():
        nav('adjustment');click('stk-add');expect(field('date')).to_have_attribute('readonly','');pick(11,14,17)
        expect(field('actual_11')).to_have_value('')
        field('actual_11').fill('18');field('reason_11').select_option('lost')
        field('actual_14').fill('2');expect(field('reason_14').locator('option[value=lost]')).to_have_count(0);field('reason_14').select_option('count')
        field('actual_17').fill('8');text('#stock-summary','1 produk tanpa selisih')
        save();text('.stock-detail','ADJ-000001');text('.stock-detail','2 produk');text('.stock-detail','−Rp1.000')
        click('stk-void');page.locator('#void-reason').fill('Salah hitung');page.locator('[data-reason-confirm]').click();text('.stock-detail','Dibatalkan')
        click('stk-back');click('stk-add');pick(11);field('actual_11').fill('20');save();text('#stock-errors','Minimal satu produk')
        click('stk-back');text('dialog','Batalkan pengisian?');page.locator('dialog button[value=cancel]').click();expect(field('actual_11')).to_have_value('20')
        click('stk-back');page.locator('dialog button[value=confirm]').click();expect(page.locator('h1')).to_have_text('Koreksi Stok')
    check('Adjustment mixed signs, zero skip, contextual reason, void and discard',adjustment)
    def responsive():
        for w,h in [(1280,800),(820,1180),(1024,1366),(390,844),(320,640)]:
            page.set_viewport_size({'width':w,'height':h})
            if w<768:
                expect(page.locator('#bottom')).to_be_visible()
                expect(page.locator('.mobile-data')).to_be_visible()
            else: expect(page.locator('.desktop-data')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            click('stk-add');pick(11);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if w<768:expect(page.locator('#bottom')).to_be_hidden()
            click('stk-back');page.locator('dialog button[value=confirm]').click()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    check('Five viewport sizes, compact list, form and bottom navigation',responsive)
    def standalone():
        page.set_viewport_size({'width':1280,'height':800});load('preview.html');nav('restock');click('stk-add');pick(11);field('price_11').fill('1');save();text('.stock-detail','RST-000001')
    check('Standalone preview routes and saves',standalone)
    assert not errors,errors
    browser.close()
print(json.dumps({'passed':len(results),'tests':results,'runtime_errors':errors},ensure_ascii=False,indent=2))
