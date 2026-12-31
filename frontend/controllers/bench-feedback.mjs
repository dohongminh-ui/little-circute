// Pure snapshot-diff earned feedback engine for the Electronics Workbench.
// Compares committed previous vs current bench snapshots so rewards fire once on genuine
// engineering milestones — never on initial load, resume, reset, drag, or undo.

export function createBenchSnapshot({
  shorted = false,
  rails = null,
  seatedCount = 0,
  supplyConnected = false,
  sensorAlive = false,
  rulePass = false,
  sketchKey = ''
} = {}) {
  return {
    shorted: !!shorted,
    rails: Array.isArray(rails) ? rails.join(' ↔ ') : '',
    seatedCount: Number(seatedCount) || 0,
    supplyConnected: !!supplyConnected,
    sensorAlive: !!sensorAlive,
    rulePass: !!rulePass,
    sketchKey: String(sketchKey || '')
  }
}

export function diffBenchFeedback(prev, next, { suppressRewards = false } = {}) {
  if (!prev || !next) return null

  // Priority 1: Power short always takes precedence (even during undo/edit if a short appears)
  if (next.shorted && (!prev.shorted || prev.rails !== next.rails)) {
    return {
      kind: 'short',
      fx: 'short',
      urgent: true,
      message: `⚠ Power short (${next.rails || '5V ↔ GND'}) — simulated power paused.`
    }
  }

  // Priority 2: Clearing a power short
  if (prev.shorted && !next.shorted) {
    return {
      kind: 'shortCleared',
      fx: 'clear',
      urgent: false,
      message: 'Short cleared — bench power restored.'
    }
  }

  if (suppressRewards || next.shorted) return null

  // Priority 3: Applying a verified sketch rule
  if (next.rulePass && (!prev.rulePass || prev.sketchKey !== next.sketchKey)) {
    return {
      kind: 'codeVerified',
      fx: 'upload',
      urgent: false,
      message: 'Code verified — live circuit matches your rule.'
    }
  }

  // Priority 4: Sensor begins producing a valid wired signal (including legitimate 0 readings)
  if (!prev.sensorAlive && next.sensorAlive) {
    return {
      kind: 'sensorAlive',
      fx: 'sensor',
      urgent: false,
      message: 'Sensor alive — receiving live readings.'
    }
  }

  // Priority 5: Power + ground rails connected cleanly
  if (!prev.supplyConnected && next.supplyConnected) {
    return {
      kind: 'supplyConnected',
      fx: 'supply',
      urgent: false,
      message: 'Supply connected — 5V and common GND live.'
    }
  }

  // Priority 6: Newly seated breadboard component
  if (next.seatedCount > prev.seatedCount) {
    return {
      kind: 'partSeated',
      fx: 'seat',
      urgent: false,
      message: 'Part seated on breadboard.'
    }
  }

  return null
}

// Direct manipulation can already have played the same cue before evaluation.
export function playFeedback(audio,event,playedFx){
  if(event&&event.fx!==playedFx)audio.fx[event.fx]?.()
}
