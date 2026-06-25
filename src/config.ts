import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { ExploreConfig } from './types.js';

const DEFAULT_DANGER_KEYWORDS = [
  '删除',
  '确认删除',
  '支付',
  '提交',
  '发布',
  '发送',
  '转账',
  '注销',
  '退出登录',
  '清空',
  '审批通过',
  '拒绝',
  'delete',
  'remove',
  'destroy',
  'pay',
  'purchase',
  'transfer',
  'logout',
  'sign out',
  'clear',
  'submit',
  'publish',
];

const configSchema = z.object({
  target: z.object({
    type: z.enum(['web', 'h5', 'electron-webview']).default('web'),
    startUrl: z.string().url(),
    viewport: z
      .object({
        width: z.number().int().positive().default(390),
        height: z.number().int().positive().default(844),
        isMobile: z.boolean().default(false),
      })
      .default({ width: 390, height: 844, isMobile: false }),
  }),
  auth: z
    .object({
      storageStatePath: z.string().optional().default(''),
    })
    .default({ storageStatePath: '' }),
  exploration: z
    .object({
      maxDepth: z.number().int().nonnegative().default(3),
      maxActions: z.number().int().positive().default(50),
      maxDurationMs: z.number().int().positive().default(120000),
      waitAfterActionMs: z.number().int().nonnegative().default(500),
      stateStableTimeoutMs: z.number().int().positive().default(3000),
    })
    .default({
      maxDepth: 3,
      maxActions: 50,
      maxDurationMs: 120000,
      waitAfterActionMs: 500,
      stateStableTimeoutMs: 3000,
    }),
  safety: z
    .object({
      allowDestructiveActions: z.boolean().default(false),
      allowedKeywords: z.array(z.string()).default([]),
      blockedKeywords: z.array(z.string()).default([]),
      dangerKeywords: z.array(z.string()).default(DEFAULT_DANGER_KEYWORDS),
    })
    .default({
      allowDestructiveActions: false,
      allowedKeywords: [],
      blockedKeywords: [],
      dangerKeywords: DEFAULT_DANGER_KEYWORDS,
    }),
  testData: z
    .object({
      defaultText: z.string().default('UI Explore Agent 测试输入'),
      defaultNumber: z.string().default('123'),
      defaultEmail: z.string().email().default('qa-test@example.com'),
    })
    .default({
      defaultText: 'UI Explore Agent 测试输入',
      defaultNumber: '123',
      defaultEmail: 'qa-test@example.com',
    }),
  output: z
    .object({
      dir: z.string().default('./explore-output'),
      markdown: z.boolean().default(true),
      json: z.boolean().default(true),
      screenshots: z.boolean().default(true),
    })
    .default({ dir: './explore-output', markdown: true, json: true, screenshots: true }),
});

export async function loadConfig(configPath: string): Promise<ExploreConfig> {
  const absoluteConfigPath = path.resolve(configPath);
  const projectRoot = path.dirname(path.dirname(absoluteConfigPath));
  const raw = await readFile(absoluteConfigPath, 'utf8');
  const parsed = configSchema.parse(JSON.parse(raw));

  const storageStatePath = parsed.auth.storageStatePath?.trim();

  return {
    ...parsed,
    auth: {
      storageStatePath: storageStatePath ? path.resolve(projectRoot, storageStatePath) : undefined,
    },
    safety: {
      ...parsed.safety,
      dangerKeywords: Array.from(new Set([...DEFAULT_DANGER_KEYWORDS, ...parsed.safety.dangerKeywords])),
      blockedKeywords: Array.from(new Set(parsed.safety.blockedKeywords)),
      allowedKeywords: Array.from(new Set(parsed.safety.allowedKeywords)),
    },
    output: {
      ...parsed.output,
      dir: path.resolve(projectRoot, parsed.output.dir),
    },
    runtime: {
      configPath: absoluteConfigPath,
      projectRoot,
      startedAt: new Date().toISOString(),
    },
  };
}

export function parseConfigPath(argv: string[]): string {
  const configFlagIndex = argv.findIndex((arg) => arg === '--config' || arg === '-c');
  if (configFlagIndex >= 0) {
    const value = argv[configFlagIndex + 1];
    if (!value) {
      throw new Error('Missing value after --config');
    }
    return value;
  }

  const inlineFlag = argv.find((arg) => arg.startsWith('--config='));
  if (inlineFlag) {
    return inlineFlag.slice('--config='.length);
  }

  return 'configs/explore.config.json';
}
