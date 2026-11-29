#!/usr/bin/env node
import { run } from '../dist/cli.js';

process.exitCode = run(process.argv.slice(2), { out: (s) => process.stdout.write(s + '\n'), err: (s) => process.stderr.write(s + '\n') });
