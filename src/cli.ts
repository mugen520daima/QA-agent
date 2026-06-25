import { loadConfig, parseConfigPath } from './config.js';
import { PlaywrightDriver } from './drivers/playwright-driver.js';
import { Explorer } from './agent/explorer.js';
import { Reporter } from './agent/reporter.js';
import path from 'node:path';

async function main(): Promise<void> {
  const configPath = parseConfigPath(process.argv.slice(2));
  console.log(`[UI Explore Case Agent] Loading config: ${path.resolve(configPath)}`);

  let config;
  try {
    config = await loadConfig(configPath);
  } catch (error) {
    console.error('[FATAL] Failed to load config:', error instanceof Error ? error.message : error);
    process.exit(1);
  }

  console.log(`[UI Explore Case Agent] Target: ${config.target.startUrl}`);
  console.log(`[UI Explore Case Agent] maxDepth=${config.exploration.maxDepth}, maxActions=${config.exploration.maxActions}`);
  console.log(`[UI Explore Case Agent] Output: ${config.output.dir}`);

  const driver = new PlaywrightDriver(config);

  try {
    await driver.launch();
    console.log('[UI Explore Case Agent] Browser launched.');
    await driver.gotoStart();
    console.log('[UI Explore Case Agent] Page loaded. Starting DFS exploration...');
  } catch (error) {
    console.error('[FATAL] Failed to launch browser or load start URL:', error instanceof Error ? error.message : error);
    await driver.close();
    process.exit(1);
  }

  const explorer = new Explorer(config, driver);
  let result;
  try {
    result = await explorer.run();
  } finally {
    await driver.close();
  }

  console.log(`[UI Explore Case Agent] Exploration complete. States: ${result.summary.statesVisited}, Actions: ${result.summary.actionsExecuted}, Issues: ${result.summary.issuesFound}`);

  const reporter = new Reporter();
  await reporter.writeAll(result);

  console.log(`[UI Explore Case Agent] Reports written to: ${config.output.dir}`);
  console.log(`  - testcases.md`);
  console.log(`  - testcases.json`);
  console.log(`  - exploration-report.md`);
  console.log(`  - state-graph.json`);
  console.log(`  - issues.json`);
  console.log(`  - risk-actions.json`);
  console.log(`  - raw-actions.json`);
  console.log(`  - screenshots/`);
}

main().catch((error) => {
  console.error('[FATAL]', error);
  process.exit(1);
});
