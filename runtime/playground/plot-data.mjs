const field=/^(?:([A-Za-z][\w.-]{0,31})\s*[:=]\s*)?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?)$/

/** Parse complete numeric lines only. Restrict labels for safe CSV headers. */
export function parseSeries(lines) {
  const points=[]
  for (const {timestamp,text} of lines) {
    const clean=text.trim().replace(/\s*([:=])\s*/g,'$1')
    const parts=clean.split(/[,;\s]+/)
    if (parts.length>8) continue
    const values=new Map()
    for (const part of parts) {
      const match=field.exec(part)
      if (!match || !Number.isFinite(Number(match[2]))) break
      const key=match[1] ?? 'Value '+(values.size+1)
      values.set(key,Number(match[2]))
    }
    if (parts.length===values.size) points.push({timestamp,values})
  }
  return points
}

export function labels(points) {
  return [...new Set(points.flatMap(point=>[...point.values.keys()]))].slice(0,8)
}

/** Export visible series in acquisition order, retaining duplicate timestamps. */
export function csv(points) {
  const keys=labels(points)
  return [['time_ms',...keys],...points.map(p=>[p.timestamp,...keys.map(k=>p.values.get(k))])]
    .map(row=>row.join(',')).join('\r\n')
}
