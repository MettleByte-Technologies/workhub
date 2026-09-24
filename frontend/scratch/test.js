const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.goto('http://localhost:5174/').catch(e => console.log('GOTO ERR', e));
    await new Promise(r => setTimeout(r, 2000));
    
    try {
      const bodyHTML = await page.evaluate(() => document.body.innerHTML);
      console.log("BODY HTML:", bodyHTML);
    } catch (e) {
      console.log("EVAL ERR", e);
    }
  } catch (e) {
    console.log("Caught:", e);
  } finally {
    await browser.close().catch(() => {});
  }
})();
