import type { Page } from '@playwright/test';
import type { Condition, Finding, PageEntry, ResolvedConfig } from '../model.js';

/** What every check is given: the open page, the entry that opened it, the condition, the config. */
export interface Ctx {
  page: Page;
  entry: PageEntry;
  condition?: Condition;
  config: ResolvedConfig;
}

export type Check = (ctx: Ctx) => Promise<Finding[]>;
