from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json, sys, mimetypes
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':800})
    page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    page.route('https://salonpos.test/**',lambda r:r.fulfill(body=(root/r.request.url.split('https://salonpos.test/')[1]).read_bytes(),content_type=mimetypes.guess_type(r.request.url)[0] or 'application/octet-stream',headers={'Access-Control-Allow-Origin':'*'}))
    def load(file):
        page.set_content((root/file).read_text().replace('<head>','<head><base href="https://salonpos.test/">'),wait_until='domcontentloaded');page.locator('h1').wait_for()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def check(name,fn):
        fn();results.append(name);print('PASS',name,flush=True)
    def click(a,**kwargs):page.locator(f'[data-a="{a}"]:visible',**kwargs).first.click()
    def act(a,v):page.locator(f'[data-a="{a}"][data-v="{v}"]:visible').click()
    def detail(id):page.locator(f'.icon-action[data-a="detail"][data-id="{id}"]:visible').click()
    def text(sel,txt):expect(page.locator(sel)).to_contain_text(txt)
    def count(n):expect(page.locator('.foot')).to_have_text(f'{n} produk')
    def initial():
        expect(page.locator('h1')).to_have_text('Layanan & Produk');count(6)
        expect(page.locator('.stat strong')).to_have_text(['6','2','2'])
        expect(page.locator('.desktop-data')).to_be_visible();expect(page.locator('.mobile-data')).to_be_hidden()
    load('index.html');check('Module entry, original catalog seed and stats',initial)
    def filters():
        act('stock','low');count(2);act('stock','empty');count(2);act('stock','all');count(6)
        page.locator('#statusFilter').select_option('inactive');count(1);expect(page.locator('.stat strong')).to_have_text(['1','0','0'])
        page.locator('#statusFilter').select_option('all');count(7);page.locator('#cat').select_option('Styling');count(3)
        page.locator('#q').fill('Gloss');count(1);page.locator('#q').fill('zzzz');text('.empty','Tidak ada hasil');click('resetFilters');count(6)
    check('Quick filters, status, category, search and reset',filters)
    def service():
        act('tab','service');expect(page.locator('.stats')).to_have_count(0);text('.foot','4 layanan');detail(3);text('.detailgrid','20%');click('list');act('tab','product')
    check('Services without metric cards and custom commission',service)
    def product_detail():
        detail(12);text('.detailgrid','Rp28.000');text('.desktop-data','Pemakaian operasional');text('.desktop-data','Penjualan');click('edit');expect(page.locator('[name=buy]')).to_have_attribute('readonly','');expect(page.locator('[name=stock]')).to_have_attribute('readonly','');page.locator('[name=price]').fill('56000');page.locator('button[type=submit]').click();text('.detailgrid','Rp56.000');text('.detailgrid','Rp28.000');click('list')
    check('Full detail, stock history, edit and preserved cost',product_detail)
    def status():
        detail(12);click('toggle');expect(page.locator('dialog')).to_be_visible();page.locator('dialog button[value=cancel]').click();text('.detailgrid','Aktif');click('toggle');page.locator('dialog button[value=confirm]').click();text('.detailgrid','Nonaktif');click('list');count(5);page.locator('#statusFilter').select_option('inactive');count(2);detail(12);click('toggle');page.locator('dialog button[value=confirm]').click();text('.detailgrid','Aktif');click('list');page.locator('#statusFilter').select_option('active');count(6)
    check('Activation/deactivation with confirmation and cancel',status)
    def add():
        click('add');page.locator('button[type=submit]').click();text('[data-error=name]','Nama wajib');page.locator('[name=name]').fill('Test product');page.locator('[name=category]').select_option('__new');page.locator('[name=newCategory]').fill('Test Category');page.locator('[name=buy]').fill('20000');page.locator('[name=price]').fill('35000');page.locator('[name=stock]').fill('3');page.locator('[name=commissionMode][value=custom]').check();page.locator('[name=ctype]').select_option('fixed');page.locator('[name=rate]').fill('5000');page.locator('[name=desc]').fill('Test description');page.locator('button[type=submit]').click();count(7);text('.toast','berhasil disimpan');detail(30);text('.detailgrid','Rp5.000');text('.detailgrid','Test Category');text('.desktop-data','Stok awal');text('.formpanel','Test description');click('list')
    check('Add product, inline validation, new category and fixed commission',add)
    def image():
        click('add');page.locator('[name=name]').fill('Draft with image');page.locator('#img').set_input_files({'name':'not-image.txt','mimeType':'text/plain','buffer':b'x'});text('#err','Gambar tidak valid');expect(page.locator('.notice-title')).to_have_css('color','rgb(163, 63, 53)');expect(page.locator('.notice-description')).to_have_css('color','rgb(69, 69, 77)');
        import base64
        png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH1sAAAAASUVORK5CYII=')
        page.locator('#img').set_input_files({'name':'test.png','mimeType':'image/png','buffer':png});expect(page.locator('.preview img')).to_be_visible();expect(page.locator('[name=name]')).to_have_value('Draft with image');click('removeImage');expect(page.locator('.preview img')).to_have_count(0);click('list')
    check('Optional image, invalid file notification colors and draft retention',image)
    def responsive():
        for w,h in [(1280,800),(820,1180),(1024,1366),(390,844),(320,640)]:
            page.set_viewport_size({'width':w,'height':h});expect(page.locator('h1')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'overflow {w}'
            if w<768:
                expect(page.locator('.mobile-data')).to_be_visible();expect(page.locator('.desktop-data')).to_be_hidden();expect(page.locator('#bottom')).to_be_visible();assert page.locator('.bottom-btn').count()==5
                assert page.locator('.fab').evaluate('(el)=>Math.abs(el.getBoundingClientRect().x+el.offsetWidth/2-innerWidth/2)<2')
                detail(12);expect(page.locator('#bottom')).to_be_hidden();expect(page.locator('.mobile-data')).to_be_visible();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');click('list');click('add');expect(page.locator('[name=name]')).to_be_visible();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');click('list')
            else:
                expect(page.locator('#side')).to_be_visible();expect(page.locator('.desktop-data')).to_be_visible();expect(page.locator('#bottom')).to_be_hidden()
        page.set_viewport_size({'width':390,'height':844});page.locator('#bottom [data-nav=cashier]').click();text('h1','Tambah Transaksi');expect(page.locator('#bottom')).to_be_hidden();page.locator('[data-nav=dashboard]:visible').first.click();page.locator('#bottom [data-nav=menu]').click();page.locator('.menu-row[data-nav=catalog]').click();count(7)
    check('Tablet landscape/portrait and 390/320px phones; centered FAB and navigation',responsive)
    page.locator('#bottom [data-nav=stock]').click();expect(page.locator('dialog.sheet')).to_be_visible();page.locator('dialog button[value=restock]').click();text('h1','Restock');page.locator('#bottom [data-nav=menu]').click();page.locator('.menu-row[data-nav=catalog]').click();count(7);results.append('Stock selection bottom sheet and route')
    page.set_viewport_size({'width':1280,'height':800});
    if page.locator('.subnav').is_visible():
        page.locator('#side [data-nav=stock]').click();expect(page.locator('.subnav')).to_have_count(0)
    page.locator('#side [data-nav=stock]').click();expect(page.locator('.subnav')).to_be_visible();page.locator('.subnav [data-nav=usage]').click();text('h1','Pemakaian Operasional');page.locator('#side [data-nav=catalog]').click();count(7);results.append('Expandable tablet stock navigation')
    assert not errors,errors
    load('preview.html');check('Standalone bundle loads and catalog seeds intact',initial)
    page.mouse.move(1260,10);page.screenshot(path=str(root/'tests'/'tablet.png'));page.set_viewport_size({'width':390,'height':844});page.mouse.move(389,1);page.screenshot(path=str(root/'tests'/'phone.png'))
    assert not errors,errors
    browser.close()
server.shutdown()
print(json.dumps({'passed':len(results),'tests':results,'runtime_errors':errors},ensure_ascii=False,indent=2))
