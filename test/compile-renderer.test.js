'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { renderCompiled } = require('../src/commands/compile-renderer');

const ANSI_RE = /\x1b\[[0-9;]*m/g;

function stripAnsi(text) {
  return text.replace(ANSI_RE, '');
}

// Runs fn while capturing everything written to stdout/stderr, then restores
// both streams even if fn throws.
function capture(fn) {
  const out = [];
  const err = [];
  const origOut = process.stdout.write;
  const origErr = process.stderr.write;

  process.stdout.write = (chunk, ...rest) => {
    out.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString());
    return true;
  };
  process.stderr.write = (chunk, ...rest) => {
    err.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString());
    return true;
  };

  try {
    fn();
  } finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
  }

  return { stdout: stripAnsi(out.join('')), stderr: stripAnsi(err.join('')) };
}

test('renderCompiled: success with a warning prints it to stdout, banner/stats omitted', () => {
  const output = [
    'AMX Mod X Compiler 1.10.0.5479',
    'Copyright (c) 2004-2013 AMX Mod X Team',
    '',
    '/path/plugin.sma(45 -- 47) : warning 217: loose indentation',
    '',
    'Header size:            138 bytes',
    'Code size:                0 bytes',
    'Done.',
  ].join('\n');

  const { stdout, stderr } = capture(() => {
    renderCompiled({ baseName: 'plugin.sma', ok: true, output });
  });

  assert.match(stdout, /\/path\/plugin\.sma:45-47: warning 217: loose indentation/);
  assert.match(stdout, /plugin\.sma/);
  assert.match(stdout, /\bOK\b/);
  assert.equal(stderr, '');

  assert.doesNotMatch(stdout, /AMX Mod X Compiler/);
  assert.doesNotMatch(stdout, /Header size/);
  assert.doesNotMatch(stdout, /Code size/);
  assert.doesNotMatch(stdout, /\bDone\./);
});

test('renderCompiled: failure with an error prints formatted error + FAILED to stdout', () => {
  const output = '/path/plugin.sma(42) : error 017: undefined symbol "foo"\n';

  const { stdout, stderr } = capture(() => {
    renderCompiled({ baseName: 'plugin.sma', ok: false, output });
  });

  assert.match(stdout, /\/path\/plugin\.sma:42: error 017: undefined symbol "foo"/);
  assert.match(stdout, /FAILED: plugin\.sma/);
  assert.equal(stderr, '');
});

test('renderCompiled: failure with unparsable output prints the raw output to stdout', () => {
  const output = [
    'Usage:   pawncc <filename> [filename...] [options]',
    '',
    'Options:',
    '         -A<num>  alignment in bytes of the data segment and the stack',
    'Error: spawn /x/amxxpc ENOENT',
  ].join('\n');

  const { stdout, stderr } = capture(() => {
    renderCompiled({ baseName: 'plugin.sma', ok: false, output });
  });

  assert.match(stdout, /Usage:   pawncc/);
  assert.match(stdout, /Error: spawn \/x\/amxxpc ENOENT/);
  assert.match(stdout, /FAILED: plugin\.sma/);
  assert.equal(stderr, '');
});

test('renderCompiled: success with no diagnostics writes only the OK status line', () => {
  const output = [
    'AMX Mod X Compiler 1.10.0.5479',
    '',
    'Header size:            138 bytes',
    'Total requirements:   16522 bytes',
    'Done.',
  ].join('\n');

  const { stdout, stderr } = capture(() => {
    renderCompiled({ baseName: 'plugin.sma', ok: true, output });
  });

  assert.doesNotMatch(stdout, /AMX Mod X Compiler/);
  assert.doesNotMatch(stdout, /Header size/);
  assert.doesNotMatch(stdout, /\bDone\./);
  assert.match(stdout, /\bOK\b/);
  assert.equal(stdout.trim().split('\n').length, 1);
  assert.equal(stderr, '');
});

test('renderCompiled: success keeps an unclassified warning/error line', () => {
  const output = [
    'AMX Mod X Compiler 1.10.0.5479',
    'unexpected: warning from an unknown tool',
    'Header size: 138 bytes',
    'Done.',
  ].join('\n');

  const { stdout, stderr } = capture(() => {
    renderCompiled({ baseName: 'plugin.sma', ok: true, output });
  });

  assert.match(stdout, /unexpected: warning from an unknown tool/);
  assert.match(stdout, /\bOK\b/);
  assert.doesNotMatch(stdout, /Header size/);
  assert.doesNotMatch(stdout, /\bDone\./);
  assert.equal(stderr, '');
});
