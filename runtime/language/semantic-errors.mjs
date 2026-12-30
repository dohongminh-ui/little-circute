export function diagnostic(node, code, message, severity = 'error', suggestions = []) {
  const { start, end, line, column } = node
  return { category: 'semantic', severity, code, message, start, end, line, column, suggestions }
}

export class SemanticError extends Error {
  constructor(node, code, message, suggestions) {
    super(message)
    this.issue = diagnostic(node, code, message, 'error', suggestions)
  }
}
