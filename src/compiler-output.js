'use strict';

/**
 * Parsing of amxxpc / Pawn compiler diagnostics.
 *
 * The compiler mixes structured diagnostics with banner/stats/usage noise on
 * the same stream. This module owns the single source of truth for telling them
 * apart; interface layers (the CLI renderer) only format the structured result.
 *
 * Recognised diagnostic shape (leading whitespace + severity case tolerated):
 *   <file>(<line>) : <severity> <code>: <message>
 *   <file>(<line> -- <endLine>) : <severity> <code>: <message>
 * where <severity> is `error`, `warning` or `fatal error`.
 */

const DIAGNOSTIC_RE = /^\s*(.*?)\(\s*(\d+)\s*(?:--\s*(\d+)\s*)?\)\s*:\s*(fatal\s+error|error|warning)\s+(\d+)\s*:\s*(.*)$/i;

/**
 * @param {string} line - one raw compiler output line
 * @returns {null|{file: string, line: number, endLine: number|null, severity: string, code: string, message: string}}
 *   null when the line is not a diagnostic.
 */
function parseCompilerDiagnostic(line) {
  if (typeof line !== 'string') return null;
  // Tolerate CRLF input when called on a single line directly.
  const text = line.replace(/\r$/, '');
  const match = DIAGNOSTIC_RE.exec(text);
  if (!match) return null;

  return {
    file:     match[1].trim(),
    line:     Number(match[2]),
    endLine:  match[3] != null ? Number(match[3]) : null,
    severity: match[4].toLowerCase().replace(/\s+/g, ' '),
    code:     match[5],
    message:  match[6].trim(),
  };
}

/**
 * Splits compiler output into structured diagnostics and everything else.
 *
 * @param {string} output
 * @returns {{diagnostics: Array<object>, other: string[]}}
 *   `other` keeps the raw (non-diagnostic) lines, including blank ones; the
 *   caller decides what to keep.
 */
function parseCompilerDiagnostics(output) {
  const diagnostics = [];
  const other = [];

  const lines = String(output == null ? '' : output).split('\n');
  for (const raw of lines) {
    const line = raw.replace(/\r$/, '');
    const diag = parseCompilerDiagnostic(line);
    if (diag) diagnostics.push(diag);
    else other.push(line);
  }

  return { diagnostics, other };
}

module.exports = { parseCompilerDiagnostic, parseCompilerDiagnostics };
