'use strict';

const chalk  = require('chalk');
const logger = require('../logger');
const { on, EVENTS } = require('../events');
const { parseCompilerDiagnostics } = require('../compiler-output');

let subscribed = false;

function dots(filename) {
  return chalk.dim(' ' + '.'.repeat(Math.max(1, 42 - filename.length)) + ' ');
}

function severityLabel(severity) {
  if (severity === 'warning') return chalk.yellow('warning');
  if (severity === 'fatal error') return chalk.red.bold('fatal error');
  return chalk.red('error');
}

/**
 * Formats one parsed diagnostic:
 *   `  <file>:<line>[-<endLine>]: <severity> <code>: <message>`
 * Location is cyan, severity is coloured by kind, code is dim, message default.
 */
function formatDiagnostic(d) {
  const loc = d.endLine != null
    ? `${d.file}:${d.line}-${d.endLine}`
    : `${d.file}:${d.line}`;
  return `  ${chalk.cyan(loc)}: ${severityLabel(d.severity)} ${chalk.dim(d.code)}: ${d.message}`;
}

// Writes lines verbatim to stdout, dropping surrounding blank lines and
// leaving exactly one trailing newline after the last emitted line.
function writeLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === '') start++;
  while (end > start && lines[end - 1].trim() === '') end--;
  for (let i = start; i < end; i++) logger.raw(lines[i] + '\n');
}

/**
 * Renders a single EVENTS.COMPILED payload.
 *
 * Every compiler diagnostic (warnings from successful compiles included) and
 * all non-diagnostic output needed to explain a failure is written to stdout
 * via logger.raw. Status lines keep their original shape/colors.
 */
function renderCompiled(payload) {
  const { baseName, ok, output } = payload;
  const { diagnostics, other } = parseCompilerDiagnostics(output || '');
  const formatted = diagnostics.map(formatDiagnostic);

  if (ok) {
    // Diagnostics first, plus any warning/error line the parser could not
    // classify — "all errors and warnings" must never be dropped. Everything
    // else (banner, sizes, "Done.") stays out of the success path.
    const stray = other.filter((line) => /warning|error/i.test(line));
    writeLines([...formatted, ...stray]);
    logger.info(`  ${baseName} ${dots(baseName)} ${chalk.green('OK')}`);
    return;
  }

  // Failure: formatted diagnostics, then the rest of the compiler output
  // (only non-diagnostic lines remain in `other`), then the status line.
  writeLines([...formatted, ...other]);
  logger.info(chalk.red(`FAILED: ${baseName}`));
}

function subscribeCompiledRendering() {
  if (subscribed) return;
  subscribed = true;
  on(EVENTS.COMPILED, renderCompiled);
}

module.exports = { subscribeCompiledRendering, renderCompiled, dots };
