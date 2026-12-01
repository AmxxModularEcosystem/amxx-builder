'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  parseCompilerDiagnostic,
  parseCompilerDiagnostics,
} = require('../src/compiler-output');

test('parseCompilerDiagnostic: standard error', () => {
  assert.deepEqual(
    parseCompilerDiagnostic('/path/plugin.sma(42) : error 017: undefined symbol "foo"'),
    {
      file: '/path/plugin.sma',
      line: 42,
      endLine: null,
      severity: 'error',
      code: '017',
      message: 'undefined symbol "foo"',
    }
  );
});

test('parseCompilerDiagnostic: ranged warning', () => {
  assert.deepEqual(
    parseCompilerDiagnostic('/path/plugin.sma(45 -- 47) : warning 217: loose indentation'),
    {
      file: '/path/plugin.sma',
      line: 45,
      endLine: 47,
      severity: 'warning',
      code: '217',
      message: 'loose indentation',
    }
  );
});

test('parseCompilerDiagnostic: Windows path + fatal error', () => {
  assert.deepEqual(
    parseCompilerDiagnostic('C:\\path\\plugin.sma(5) : fatal error 100: cannot read from file: "x"'),
    {
      file: 'C:\\path\\plugin.sma',
      line: 5,
      endLine: null,
      severity: 'fatal error',
      code: '100',
      message: 'cannot read from file: "x"',
    }
  );
});

test('parseCompilerDiagnostic: leading whitespace is trimmed from the file', () => {
  assert.deepEqual(
    parseCompilerDiagnostic('   /path/plugin.sma(1) : warning 001: something'),
    {
      file: '/path/plugin.sma',
      line: 1,
      endLine: null,
      severity: 'warning',
      code: '001',
      message: 'something',
    }
  );
});

test('parseCompilerDiagnostic: severity keyword is case-insensitive', () => {
  const d = parseCompilerDiagnostic('/path/plugin.sma(3) : ERROR 001: boom');
  assert.equal(d.severity, 'error');
  assert.equal(d.code, '001');
  assert.equal(d.message, 'boom');
});

test('parseCompilerDiagnostic: non-diagnostic lines return null', () => {
  assert.equal(parseCompilerDiagnostic('AMX Mod X Compiler 1.10.0.5479'), null);
  assert.equal(parseCompilerDiagnostic('Header size:            138 bytes'), null);
  assert.equal(parseCompilerDiagnostic('Done.'), null);
  assert.equal(parseCompilerDiagnostic(''), null);
  assert.equal(parseCompilerDiagnostic('Usage:   pawncc <filename> [filename...]'), null);
});

test('parseCompilerDiagnostics: splits diagnostics from other lines', () => {
  const output = [
    'AMX Mod X Compiler 1.10.0.5479',
    '/path/plugin.sma(42) : error 017: undefined symbol "foo"',
    '/path/plugin.sma(45 -- 47) : warning 217: loose indentation',
    'Header size: 138 bytes',
    'Done.',
  ].join('\n');

  const { diagnostics, other } = parseCompilerDiagnostics(output);

  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0].code, '017');
  assert.equal(diagnostics[1].endLine, 47);
  assert.deepEqual(other, [
    'AMX Mod X Compiler 1.10.0.5479',
    'Header size: 138 bytes',
    'Done.',
  ]);
});

test('parseCompilerDiagnostics: tolerates CRLF line endings', () => {
  const output =
    '/path/plugin.sma(1) : error 001: boom\r\n' +
    'some other line\r\n';

  const { diagnostics, other } = parseCompilerDiagnostics(output);

  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].message, 'boom');
  assert.deepEqual(other, ['some other line', '']);
});

test('parseCompilerDiagnostics: empty / null output', () => {
  assert.deepEqual(parseCompilerDiagnostics(''), { diagnostics: [], other: [''] });
  assert.deepEqual(parseCompilerDiagnostics(null), { diagnostics: [], other: [''] });
});
