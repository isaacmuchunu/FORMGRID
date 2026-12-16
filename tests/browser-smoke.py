"""Optional Chromium smoke test. Requires Python Playwright and Chromium."""
import os, subprocess, tempfile, time, urllib.request, urllib.error, socket
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    base=f'http://127.0.0.1:{port}'
    env={**os.environ,'PORT':str(port),'HOST':'127.0.0.1','SQLITE_PATH':str(Path(tmp)/'test.db'),'PUBLIC_ORIGIN':base,'DATABASE_URL':''}
    server=subprocess.Popen(['node','apps/api/src/main.js'],cwd=root,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    try:
        for _ in range(80):
            try: urllib.request.urlopen(base+'/api/health',timeout=.5);break
            except OSError: time.sleep(.1)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
            page=browser.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
            page.set_default_timeout(6500);page.goto(base);page.get_by_role('button',name='Create an account').click();page.get_by_label('Email',exact=True).fill('browser@example.com');page.get_by_label('Password',exact=True).fill('test-password-123');page.get_by_role('button',name='Create account',exact=True).click();page.get_by_role('heading',name='Your forms').wait_for();page.get_by_role('button',name='+ New form',exact=True).click();page.locator('.artboard').wait_for();
            page.get_by_role('textbox',name='Form name').fill('Browser census');page.get_by_role('textbox',name='Form name').press('Enter');page.get_by_title('Drag or click to add Short text').click();page.get_by_role('textbox',name='Label / text').fill('School');page.get_by_role('textbox',name='Label / text').press('Tab');page.get_by_title('Drag or click to add Button',exact=True).click();page.get_by_role('button',name='Style',exact=True).click();page.get_by_role('button',name='Apply #2563EB').click();page.get_by_role('button',name='Save',exact=True).click();page.get_by_text('Draft saved to server.',exact=True).wait_for();page.get_by_role('button',name='Publish',exact=True).click();page.get_by_role('heading',name='Your form is live').wait_for();url=page.get_by_label('Shareable URL').input_value();
            respondent=browser.new_page(viewport={'width':390,'height':844});respondent.on('pageerror',lambda e:errors.append(str(e)));respondent.goto(url);respondent.get_by_label('School',exact=True).fill('Kikuyu Primary');respondent.get_by_role('button',name='Submit response').click();respondent.get_by_role('heading',name='Response received').wait_for();page.get_by_role('button',name='View responses').click();page.get_by_text('Kikuyu Primary',exact=True).wait_for();assert not errors,errors
            print('Chromium: registration → editor → style → server save → publication → public response → response dashboard passed.')
            if os.environ.get('FORMGRID_SCREENSHOT'): page.screenshot(path=os.environ['FORMGRID_SCREENSHOT'],full_page=True)
            browser.close()
    finally:
        server.terminate();server.wait(timeout=10)
