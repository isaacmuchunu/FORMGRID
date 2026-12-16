"""Capture the real bundled React designer with a sample schema; no backend or network required."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
root=Path(__file__).resolve().parents[1]
o=root/'apps/web/offline'
doc=json.loads((root/'examples/enrollment.json').read_text())
doc['integration']['spreadsheetId']=''
code=(o/'app.js').read_text().rsplit('ReactDOM.render(',1)[0]
code+='\nReactDOM.render(React.createElement(createApp(React,validateDefinition),{definition:'+json.dumps(doc)+',googleStatus:{configured:false,connected:false},onSave:()=>{},onBack:()=>{},onPublish:()=>{},onRules:()=>{}}),document.getElementById("root"));'
html='<!doctype html><html><head><meta charset="utf-8"><style>'+(o/'styles.css').read_text()+'</style></head><body><div id="root"></div><script>'+(o/'react.js').read_text()+'</script><script>'+(o/'react-dom.js').read_text()+'</script><script>'+code+'</script></body></html>'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1050},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html,wait_until='load');page.locator('.artboard').wait_for()
    output=root/'docs/images/designer.png';output.parent.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(output));assert not errors,errors
    Image.open(output).save(output.with_suffix('.webp'), 'WEBP', quality=90, method=6);output.unlink()
    browser.close()
