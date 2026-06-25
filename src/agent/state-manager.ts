import path from 'node:path';
import type { Page } from 'playwright';
import type { ExploreConfig, PageState } from '../types.js';
import { buildStateHash } from '../utils/hash.js';
import { ensureDir, relativePath } from '../utils/fs.js';
import { splitVisibleText } from '../utils/text.js';
import { ElementCollector } from './element-collector.js';

export class StateManager {
  private stateCounter = 0;
  private readonly elementCollector = new ElementCollector();

  constructor(private readonly config: ExploreConfig) {}

  async collect(page: Page): Promise<PageState> {
    const stateId = this.nextStateId();
    const [title, rawText, dialogText] = await Promise.all([
      page.title().catch(() => ''),
      page.locator('body').innerText({ timeout: 1000 }).catch(() => ''),
      this.collectDialogText(page),
    ]);
    const interactiveElements = await this.elementCollector.collect(page).catch(() => []);
    const visibleText = splitVisibleText(rawText);
    const screenshotPath = await this.captureScreenshot(page, stateId);
    const stateHash = buildStateHash({
      url: page.url(),
      title,
      visibleText,
      interactiveElements,
      dialogText,
    });

    return {
      stateId,
      url: page.url(),
      title,
      visibleText,
      interactiveElements,
      screenshotPath,
      stateHash,
      dialogText,
      createdAt: new Date().toISOString(),
    };
  }

  private async collectDialogText(page: Page): Promise<string | undefined> {
    const text = await page
      .locator('[role="dialog"], dialog, .modal, .ant-modal, .semi-modal, .el-dialog')
      .first()
      .innerText({ timeout: 300 })
      .catch(() => '');
    return text.trim() || undefined;
  }

  private async captureScreenshot(page: Page, stateId: string): Promise<string | undefined> {
    if (!this.config.output.screenshots) {
      return undefined;
    }
    const screenshotDir = path.join(this.config.output.dir, 'screenshots');
    await ensureDir(screenshotDir);
    const absolutePath = path.join(screenshotDir, `${stateId}.png`);
    await page.screenshot({ path: absolutePath, fullPage: true }).catch(() => undefined);
    return relativePath(this.config.output.dir, absolutePath);
  }

  private nextStateId(): string {
    this.stateCounter += 1;
    return `state_${String(this.stateCounter).padStart(3, '0')}`;
  }
}
