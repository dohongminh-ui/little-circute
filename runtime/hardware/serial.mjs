function format(value, type, format) {
  if (type === 'string') return value
  if (type === 'char' && format === undefined) return String.fromCharCode(value & 255)
  if (type === 'float') {
    const places = Number.isInteger(format) ? Math.max(0, Math.min(20, format)) : 2
    return value.toFixed(places)
  }
  const base = Number.isInteger(format) && format >= 2 && format <= 36 ? format : 10
  return (base === 10 ? value : value >>> 0).toString(base).toUpperCase()
}

/** Serial history is bounded independently of the number of prints in one tick. */
export class SerialBuffer {
  constructor({ maxSerialLines = 1000, maxLineLength = 2048 }) {
    for (const limit of [maxSerialLines, maxLineLength]) {
      if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Invalid serial buffer size.')
    }
    this.maxLines = maxSerialLines
    this.width = maxLineLength
    this.lines = []
    this.count = 0
    this.partial = ''
    this.baud = null
  }

  restart(timestamp) {
    if (this.partial) this.finish(timestamp)
    this.partial = '--- restart ---'.slice(0, this.width)
    this.finish(timestamp)
    this.baud = null
  }

  finish(timestamp) {
    this.lines[this.count % this.maxLines] = { timestamp, text: this.partial }
    this.partial = ''
    this.count++
  }

  since(previous = 0) {
    const result = []
    for (let i = Math.max(previous, this.count - this.lines.length); i < this.count; i++) {
      result.push({ ...this.lines[i % this.maxLines] })
    }
    return result
  }

  handle({ name, args, argumentTypes }, timestamp) {
    if (name === 'Serial.begin') {
      this.baud = Math.trunc(args[0])
      return
    }
    const text = args.length ? format(args[0], argumentTypes[0], args[1]) : ''
    const parts = text.split(/\r?\n/)
    // Earlier complete lines cannot survive the history limit.
    const skip = Math.max(0, parts.length - this.maxLines - 1)
    if (skip) {
      this.count += skip
      this.partial = ''
    }
    for (let i = skip; i < parts.length; i++) {
      if (i > skip) this.finish(timestamp)
      this.partial += parts[i].slice(0, this.width - this.partial.length)
    }
    const newline = name === 'Serial.println'
    if (newline) this.finish(timestamp)
    return new TextEncoder().encode(text).length + (newline ? 2 : 0)
  }
}
