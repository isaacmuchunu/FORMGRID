"""Offline React keyboard/accessibility smoke test. Not a WCAG conformance audit."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; offline=root/'apps/web/offline'
doc=json.loads((root/'examples/enrollment.json').read_text());doc['integration']['spreadsheetId']=''
code=(offline/'app.js').read_text().rsplit('ReactDOM.render(',1)[0]
code+='\nReactDOM.render(React.createElement(createApp(React,validateDefinition),{definition:'+json.dumps(doc)+',googleStatus:{configured:false,connected:false},onSave:()=>{},onBack:()=>{},onPublish:()=>{},onRules:()=>{}}),document.getElementById("root"));'
html='<!doctype html><html lang="en"><head><meta charset="utf-8"><style>'+(offline/'styles.css').read_text()+'</style></head><body><div id="root"></div><script>'+(offline/'react.js').read_text()+'</script><script>'+(offline/'react-dom.js').read_text()+'</script><script>'+code+'</script></body></html>'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html,wait_until='load');page.locator('.artboard').wait_for()
    node=page.locator('.node').first;node.focus();assert node.get_attribute('aria-pressed')=='true'
    x=node.evaluate('(el)=>parseFloat(el.style.left)');node.press('ArrowRight');assert node.evaluate('(el)=>parseFloat(el.style.left)')==x+doc['canvas']['gridSize']
    node.press('ArrowLeft');assert node.evaluate('(el)=>parseFloat(el.style.left)')==x
    # An unrelated toolbar button must not move the selected node.
    page.get_by_role('button',name='Grid',exact=True).focus();page.keyboard.press('ArrowRight');assert node.evaluate('(el)=>parseFloat(el.style.left)')==x
    page.get_by_title('Drag or click to add Short text').focus();page.keyboard.press('Enter');assert page.locator('.node').count()==len(doc['elements'])+1
    page.get_by_role('button',name='Style',exact=True).click();page.get_by_role('button',name='Apply #2563EB').focus();page.keyboard.press('Enter')
    assert page.get_by_role('status').inner_text()=='Element appearance updated'
    # Spectrum preview must not mutate the form. Click commits; keyboard and themes work.
    spectrum=page.locator('.spectrum-sv'); selected=page.locator('.spectrum-readout code').inner_text()
    spectrum.hover(position={'x':80,'y':25}); candidate=page.locator('.spectrum-readout code').inner_text(); assert candidate!=selected
    page.locator('.panel-heading').last.hover(); assert page.locator('.spectrum-readout code').inner_text()==selected
    spectrum.click(position={'x':80,'y':25}); assert page.locator('.spectrum-readout code').inner_text()==candidate
    page.get_by_role('button',name='Undo',exact=True).click(); assert page.locator('.spectrum-readout code').inner_text()==selected
    page.get_by_label('Hue',exact=True).focus(); page.keyboard.press('ArrowRight'); assert page.get_by_role('status').inner_text()=='Element appearance updated'
    page.get_by_role('button',name='Theme',exact=True).click(); page.get_by_role('button',name='Apply Ocean blue theme').click(); assert page.get_by_role('status').inner_text()=='Ocean blue theme applied'
    page.get_by_role('button',name='Preview',exact=True).click();page.get_by_role('heading',name='Respondent preview').wait_for()
    # All rendered text inputs/areas in the preview must have labels or accessible names.
    unnamed=page.locator('form input:not([type=hidden]), form textarea, form select').evaluate_all('(els)=>els.filter(e=>!(e.labels&&e.labels.length)&&!e.getAttribute("aria-label")&&!e.getAttribute("aria-labelledby")).map(e=>e.outerHTML)')
    assert not unnamed,unnamed
    assert not errors,errors
    print('Chromium offline accessibility: keyboard select/move/add, toolbar isolation, colour controls, live status and preview field labels passed.')
    browser.close()
