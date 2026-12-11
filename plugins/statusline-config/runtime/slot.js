'use strict';

const fs = require('fs');
const path = require('path');
const { SLOT_COLORS } = require('./lib/theme.js');
const { stripBom } = require('./lib/text.js');

const FORMAT_VERSION = 1;
const EXIT_FAIL = 1;
const EXIT_USAGE = 2;
const SLOT_FILE = ['.claude', 'statusline.json'];
const NAME = /^[A-Za-z][A-Za-z0-9._-]*$/;
const LINK = /^https?:\/\/[^\s]+$/;

const HELP = `Usage: node slot.js <command> [options]

Writes the project slot file <project>/.claude/statusline.json, which the
status line's "slot" module shows. Turn the module on in /statusline-config.

Commands
  set <name> <text>   Show <text> as the slot <name>; a new name goes last
  clear <name>        Remove the slot <name>
  clear --all         Remove every slot (deletes the file)
  list                Print the file

Options
  --color <c>         ${Object.keys(SLOT_COLORS).join(', ')} (default: terminal color)
  --link <url>        Make the text a link (http or https), when links are on
  --project <dir>     Project root (default: $CLAUDE_PROJECT_DIR, else the cwd)
  -h, --help          Show this help

Prints nothing on success. Exit 1 on an unreadable slot file, 2 on bad usage.`;

class UsageError extends Error {}

function parseArgs(argv) {
  const positional = [];
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--all') opts.all = true;
    else if (a === '--color' || a === '--link' || a === '--project') {
      if (i + 1 >= argv.length) throw new UsageError(`${a} needs a value`);
      opts[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) throw new UsageError(`unknown option ${a}`);
    else positional.push(a);
  }
  return { positional, opts };
}

function slotFile(opts, env) {
  const root = opts.project || env.CLAUDE_PROJECT_DIR || process.cwd();
  return path.join(root, ...SLOT_FILE);
}

function readDoc(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return { version: FORMAT_VERSION, slots: {} };
  }
  let doc;
  try {
    doc = JSON.parse(stripBom(text));
  } catch {
    doc = null;
  }
  const slots = doc && doc.slots;
  if (!slots || typeof slots !== 'object' || Array.isArray(slots)) {
    throw new Error(`${file} is not a slot file; fix or delete it first`);
  }
  return { ...doc, version: FORMAT_VERSION, slots };
}

function writeDoc(file, doc) {
  if (!Object.keys(doc.slots).length) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function entryOf(text, opts) {
  if (typeof text !== 'string' || !text.trim()) throw new UsageError('set needs <name> <text>');
  const entry = { text };
  if (opts.color !== undefined) {
    if (!Object.hasOwn(SLOT_COLORS, opts.color)) {
      throw new UsageError(`--color must be one of ${Object.keys(SLOT_COLORS).join(', ')}`);
    }
    entry.color = opts.color;
  }
  if (opts.link !== undefined) {
    if (!LINK.test(opts.link)) throw new UsageError('--link must be an http or https URL');
    entry.link = opts.link;
  }
  return entry;
}

function checkName(name) {
  if (!name || !NAME.test(name)) {
    throw new UsageError(
      'a slot name starts with a letter and uses letters, digits, dot, dash or underscore',
    );
  }
}

function run(argv, env, out) {
  const { positional, opts } = parseArgs(argv);
  const [command, name, text, ...extra] = positional;
  if (opts.help || !command) return out(HELP);
  const file = slotFile(opts, env);
  if (command === 'list') return out(JSON.stringify(readDoc(file), null, 2));
  if (command === 'set') {
    if (extra.length) throw new UsageError('quote <text> when it has spaces');
    checkName(name);
    const doc = readDoc(file);
    doc.slots = { ...doc.slots, [name]: entryOf(text, opts) };
    return writeDoc(file, doc);
  }
  if (command === 'clear') {
    if (opts.all) return writeDoc(file, { slots: {} });
    checkName(name);
    const doc = readDoc(file);
    delete doc.slots[name];
    return writeDoc(file, doc);
  }
  throw new UsageError(`unknown command ${command}`);
}

function main() {
  try {
    run(process.argv.slice(2), process.env, (s) => process.stdout.write(s + '\n'));
  } catch (e) {
    process.stderr.write(`slot: ${e.message}\n`);
    if (e instanceof UsageError) process.stderr.write('Run with --help for usage.\n');
    process.exitCode = e instanceof UsageError ? EXIT_USAGE : EXIT_FAIL;
  }
}

if (require.main === module) main();

module.exports = { run, HELP };
