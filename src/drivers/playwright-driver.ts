import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import type { ExploreConfig } from '../types.js';

export class PlaywrightDriver {
  private browser?: Browser;
  private context?: BrowserContext;
  private page?: Page;

  constructor(private readonly config: ExploreConfig) {}

  async launch(): Promise<Page> {
    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext({
      viewport: {
        width: this.config.target.viewport.width,
        height: this.config.target.viewport.height,
      },
      isMobile: this.config.target.viewport.isMobile,
      hasTouch: this.config.target.viewport.isMobile,
      storageState: this.config.auth.storageStatePath || undefined,
    });
    this.page = await this.context.newPage();
    return this.page;
  }

  getPage(): Page {
    if (!this.page) {
      throw new Error('Playwright page has not been initialized. Call launch() first.');
    }
    return this.page;
  }

  async gotoStart(): Promise<void> {
    const page = this.getPage();
    await page.goto(this.config.target.startUrl, {
      waitUntil: 'domcontentloaded',
      timeout: this.config.exploration.stateStableTimeoutMs,
    });
    await this.waitForStable();
  }

  async waitForStable(): Promise<void> {
    const page = this.getPage();
    await page
      .waitForLoadState('domcontentloaded', {
        timeout: this.config.exploration.stateStableTimeoutMs,
      })
      .catch(() => undefined);
    await page
      .waitForLoadState('networkidle', {
        timeout: Math.min(this.config.exploration.stateStableTimeoutMs, 3000),
      })
      .catch(() => undefined);
    if (this.config.exploration.waitAfterActionMs > 0) {
      await page.waitForTimeout(this.config.exploration.waitAfterActionMs);
    }
  }

  async close(): Promise<void> {
    await this.context?.close().catch(() => undefined);
    await this.browser?.close().catch(() => undefined);
  }
}
