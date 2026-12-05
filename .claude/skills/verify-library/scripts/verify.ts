#!/usr/bin/env bun
import { parseArgs } from 'node:util';
import { errorText, finish, report } from './common';
import { doctor } from './doctor';
import { cleanup, serve, setup, stop } from './runs';
import { adopt } from './adopt';
import { diff, frames } from './pixels';
import { shots } from './shots';

const USAGE = `usage: verify.ts <command>
  doctor                       is this checkout worth driving, and what does the live site serve
  setup [--run <id>]           make a run folder with a scratch library and an evidence folder
  cleanup <run>                stop the run's server, delete its scratch files, keep its evidence
  frames <sheet.png> --pet <pet.json> --out <dir> [--ref <dir>] [--scale <n>]
                               crop every frame, compare with reference frames, enlarge the sheet
  diff <a.png> <b.png> [--out <diff.png>]
                               count differing pixels, draw them in red
  shots <url> --out <dir> [--count <n>] [--every <ms>] [--eval <js>]
                               load a page in headless Chrome and screenshot it n times, ms apart
  serve <dir> --run <run>      serve a build output on 127.0.0.1 the way Pages does, one server per run
  stop --run <run>             stop the run's server and forget it, keep the run's files
  adopt <base-url> --out <dir> [<id>...]
                               fetch index.json and each pet like /pet adopt, run its checks`;

let command: string | undefined;
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      run: { type: 'string' },
      pet: { type: 'string' },
      out: { type: 'string' },
      ref: { type: 'string' },
      scale: { type: 'string', default: '3' },
      count: { type: 'string', default: '2' },
      every: { type: 'string', default: '1700' },
      eval: { type: 'string' },
    },
  });
  const [name, ...args] = positionals;
  command = name;
  switch (command) {
    case 'frames':
      if (args[0] === undefined || values.pet === undefined || values.out === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      await frames(args[0], values.pet, values.out, values.ref, Number(values.scale));
      break;
    case 'shots':
      if (args[0] === undefined || values.out === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      await shots(args[0], values.out, Number(values.count), Number(values.every), values.eval);
      break;
    case 'serve':
      if (args[0] === undefined || values.run === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      if (serve(args[0], values.run)) {
        await new Promise(() => {});
      }
      break;
    case 'stop':
      if (values.run === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      stop(values.run);
      break;
    case 'adopt':
      if (args[0] === undefined || values.out === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      await adopt(args[0], args.slice(1), values.out);
      break;
    case 'diff':
      if (args[0] === undefined || args[1] === undefined) {
        console.error(USAGE);
        process.exit(2);
      }
      await diff(args[0], args[1], values.out);
      break;
    case 'doctor':
      await doctor();
      break;
    case 'setup':
      setup(values.run);
      break;
    case 'cleanup':
      cleanup(args[0]);
      break;
    default:
      console.error(USAGE);
      process.exit(2);
  }
} catch (error) {
  report('FAIL', command === undefined ? errorText(error) : `${command}: ${errorText(error)}`);
}
finish();
