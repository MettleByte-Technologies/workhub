import puppeteer, { Browser } from 'puppeteer';

export class PdfService {
  /**
   * Launches a Puppeteer browser instance.
   * Configures arguments to run smoothly in standard or containerized environments.
   */
  async launchBrowser(): Promise<Browser> {
    try {
      // Log Puppeteer executable path for debugging
      const executablePath = puppeteer.executablePath();
      console.log('Puppeteer executable path:', executablePath);

      return await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      });
    } catch (error) {
      console.error('Failed to launch Puppeteer browser:', error);
      throw new Error(
        `PDF Generation Error: Could not initialize browser context. Details: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Generates a PDF buffer from an HTML string using a shared browser instance.
   * Automatically opens a new tab and guarantees it is closed after rendering.
   */
  async generateFromHtml(browser: Browser, htmlContent: string): Promise<Buffer> {
    let page;
    try {
      page = await browser.newPage();

      // Set a longer timeout for content loading (60 seconds)
      page.setDefaultTimeout(60000);
      page.setDefaultNavigationTimeout(60000);

      // Load the pre-compiled HTML content
      // Use 'domcontentloaded' instead of 'networkidle0' for faster, more reliable rendering
      // This waits for the DOM to be ready but doesn't wait for all network resources
      await page.setContent(htmlContent, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });

      // Give the page a moment to settle before rendering
      await new Promise(resolve => setTimeout(resolve, 500));

      // Render A4 PDF with standard margins
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '15mm',
          bottom: '15mm',
          left: '15mm',
          right: '15mm',
        },
      });

      return Buffer.from(pdfBuffer);
    } catch (error) {
      console.error('Error generating PDF from HTML:', error);
      throw new Error(
        `PDF Generation Error: Failed to render HTML content. Details: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      if (page) {
        try {
          await page.close();
        } catch (closeError) {
          console.error('Failed to close Puppeteer tab:', closeError);
        }
      }
    }
  }
}
