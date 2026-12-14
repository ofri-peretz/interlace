#!/usr/bin/env node
// `npx @interlace/ui <args>` runs `interlace-ui <args>`. Nothing else lives here:
// the CLI is the one implementation, this package only gives it the scoped name.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const cli = createRequire(import.meta.url).resolve('interlace-ui/dist/index.js');
const { status, signal } = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit' });
if (signal) process.kill(process.pid, signal);
process.exit(status ?? 1);
