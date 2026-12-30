const styles = `
.terminal-pick {
  width:100%; min-width:0; box-sizing:border-box; max-height:min(260px, 40vh); overflow-y:auto;
  background:#10231e; color:#cee4d9; font:12px/1.35 system-ui,sans-serif; overflow-wrap:anywhere;
}
.terminal-pick > div {
  display:grid; grid-template-columns:44px repeat(2,minmax(0,1fr)); align-items:center;
  padding:4px; gap:4px; border-bottom:1px solid #2e4940;
}
.terminal-pick > .terminal-head {
  position:sticky; top:0; z-index:1; background:#10231e; grid-template-columns:1fr auto;
}
.terminal-pick button {
  box-sizing:border-box; min-width:0; min-height:34px; height:auto; padding:4px; white-space:normal;
  overflow-wrap:anywhere; font:inherit; background:#19352c; color:#e1efe8; cursor:pointer;
  border:1px solid #46695b; border-radius:4px;
}
.terminal-pick button:disabled { cursor:default; opacity:.6; background:transparent }
.terminal-pick button:focus-visible { outline:2px solid #e2f6ed; outline-offset:1px }
.terminal-pick button[aria-pressed=true] { border-color:#91d8be; background:#295647 }
.terminal-pick[data-mismatch=true] [role=status] { color:#ffce92 }
.terminal-pick[data-mismatch=true] button[aria-pressed=true] { background:#463520; border-color:#ecb676 }
`

export function mountTerminals(host, wires, done, onConnect) {
  const create = tag => host.ownerDocument.createElement(tag)
  const panel = create('div'), status = create('div')
  const style = create('style')
  style.textContent = styles
  panel.className = 'terminal-pick'
  status.setAttribute('role', 'status')
  const undo = create('button'), header = create('div')
  header.className = 'terminal-head'
  undo.type = 'button'
  undo.textContent = 'Undo'
  header.append(status, undo)
  panel.append(header)
  const ends = []
  for (const wire of wires) {
    const row = create('div'), label = create('span')
    label.textContent = wire.color
    row.append(label)
    for (const side of ['from', 'to']) {
      const button = create('button')
      button.type = 'button'
      button.textContent = wire[side]
      button.setAttribute('aria-label', `${wire.color}: ${wire[side]}`)
      button.onclick = () => pick(wire.id, side)
      ends.push({wire, side, button})
      row.append(button)
    }
    panel.append(row)
  }
  const connected = new Set(done)
  let first, wrong
  undo.onclick = () => {
    if (wrong) wrong = null
    else first = null
    render()
  }
  function render() {
    for (const end of ends) {
      end.button.disabled = connected.has(end.wire.id)
      end.button.setAttribute('aria-pressed', end === first || end === wrong)
    }
    panel.setAttribute('data-mismatch', Boolean(wrong))
    undo.disabled = !first
    if (wrong) status.textContent = `${first.wire[first.side]} and ${wrong.wire[wrong.side]} belong to different wires. Undo to retry.`
    else if (first) status.textContent = `${first.wire[first.side]} selected. Pick another terminal.`
    else if (wires.every(w => connected.has(w.id))) status.textContent = 'All wires connected.'
    else status.textContent = 'Start at either end.'
  }
  function pick(id, side) {
    const end = ends.find(e => e.wire.id === id && e.side === side)
    if (wrong || connected.has(id) || !end || end === first) return
    if (!first) {
      first = end
      render()
    } else if (first.side!==side && (first.wire===end.wire || first.wire.to===end.wire.to || first.wire.from===end.wire.from)) {
      const lead=first.wire.to===end.wire.to ? (side==='from'?end:first) : (side==='to'?end:first)
      connected.add(lead.wire.id)
      first = null
      render()
      onConnect(lead.wire)
    } else {
      wrong = end
      render()
    }
  }
  host.replaceChildren(style, panel)
  render()
  return {pick}
}