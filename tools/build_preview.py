from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
common=['utils/format.js','utils/icons.js','data/catalog.js','services/settings-store.js','services/catalog-store.js','services/stock-engine.js','components/actions.js','components/forms.js','components/data-display.js','components/filters.js','components/feedback.js','components/overlays.js','components/list-kit.js','components/navigation.js','layouts/app-shell.js','pages/catalog.js','pages/stock.js','data/employees.js','services/employee-store.js','pages/employees.js','services/pos-store.js','pages/pos.js','pages/transactions.js','services/payroll-store.js','pages/payroll.js','pages/settings.js','pages/dashboard.js']
css='\n'.join((root/'styles'/f).read_text() for f in ['tokens.css','base.css','components.css','responsive.css','pos.css','list-kit.css','transactions.css','stock-list.css','catalog-list.css','employees-list.css','payroll.css','settings.css','dashboard.css'])
for entry,script,output in [('index.html','app.js','preview.html'),('ui-kit.html','pages/ui-kit.js','ui-kit-preview.html')]:
    js='\n'.join(re.sub(r'^export\s+','',re.sub(r'^import .*?;\s*\n','',(root/f).read_text(),flags=re.M),flags=re.M) for f in common+[script])
    html=(root/entry).read_text()
    html=re.sub(r'<link rel="stylesheet" href="styles/[^\"]+">','',html).replace('</head>',f'<style>{css}</style></head>').replace(f'<script type="module" src="{script}"></script>',f'<script>(()=>{{\n{js}\n}})();</script>')
    if entry=='ui-kit.html':html=html.replace('href="index.html"','href="preview.html"')
    (root/output).write_text(html)
