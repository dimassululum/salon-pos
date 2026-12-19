"""Run against the actual standalone preview: python tests/mobile_compact.py."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
html = (root / 'preview.html').read_text()
geometry = """rows => rows.map(r => {
  const b=e=>e.getBoundingClientRect(), i=r.querySelector('.compact-identity'),
    s=r.querySelector('.compact-record-status'), a=r.querySelector('.icon-action'),
    f=r.querySelector('.compact-financials'), rr=b(r), ir=b(i), sr=b(s), ar=b(a);
  return {name:i.innerText, ok:ir.right<=sr.left+0.5 && sr.right<=ar.left+0.5 &&
    ar.right<=rr.right+0.5 && ar.width>=48 && ar.height>=48 &&
    r.scrollWidth<=r.clientWidth+1 &&
    (!f||b(f).top>=Math.max(ir.bottom,sr.bottom,ar.bottom)-0.5)};
})"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    for width in (320, 360, 390, 430, 767):
        page=browser.new_page(viewport={'width':width,'height':900})
        page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(html,wait_until='domcontentloaded')
        def check_rows(label):
            rows=page.locator('.mobile-data .compact-master')
            assert rows.count()>0,label
            for row in rows.evaluate_all(geometry):
                assert row['ok'],(width,label,row)
            assert page.locator('body').evaluate('(e)=>e.scrollWidth<=innerWidth')
            assert rows.count()==page.locator('.desktop-data tbody tr').count()
        expect(page.locator('h1')).to_have_text('Layanan & Produk')
        page.locator('#statusFilter').select_option('all')
        check_rows('Produk')
        assert page.locator('.compact-product .compact-financials .status.warning').count()>0
        assert page.locator('.compact-product .compact-financials .status.error').count()>0
        assert page.locator('.compact-product .compact-record-status .status.off').count()>0
        assert page.locator('.compact-product .compact-financials').first.inner_text().find('HPP')>=0
        page.locator('[data-a="tab"][data-v="service"]:visible').click()
        check_rows('Layanan')
        assert 'Komisi' in page.locator('.compact-financials').first.inner_text()
        page.locator('.mobile-data .compact-master .icon-action').first.click()
        expect(page.locator('h1')).to_have_text('Detail Layanan')
        page.locator('.formtop .back').click()
        page.locator('[data-nav="menu"]:visible').click()
        page.locator('[data-nav="employees"]:visible').click()
        page.locator('#emp-status-filter').select_option('all')
        check_rows('Pegawai')
        nadia=page.locator('.mobile-data .compact-master').filter(has_text='Nadia Putri')
        expect(nadia.locator('.compact-identity .muted')).to_have_text('Kasir')
        page.locator('.mobile-data .compact-master .icon-action').first.click()
        expect(page.locator('h1')).to_have_text('Detail Pegawai')
        page.locator('.formtop .back').click()
        expect(page.locator('#emp-status-filter')).to_have_value('all')
        assert not errors,errors
        print('PASS',width,'px: product, service, employee geometry and detail navigation')
        page.close()
    page=browser.new_page(viewport={'width':1024,'height':768})
    page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
    page.set_content(html,wait_until='domcontentloaded')
    expect(page.locator('.desktop-data')).to_be_visible()
    expect(page.locator('.mobile-data')).to_be_hidden()
    print('PASS tablet: existing table visible, compact list hidden')
    browser.close()
