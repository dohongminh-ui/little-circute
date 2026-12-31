/** Per-slice, opt-in observations. Store source offsets, never AST or scope references. */
export class ExecutionTrace {
  timestamp = 0
  count = 0
  events = []
  breakpoints = new Set()

  record(kind, {start,end,line}, details) {
    this.events[this.count++ % 256] = {kind,start,end,line,timestamp:this.timestamp,...details}
  }

  comparison(node,left,right,result) {
    this.record('comparison',node,{left,right,operator:node.operator,result:Boolean(result)})
  }

  drain() {
    const dropped=this.count-this.events.length
    const index=this.count % 256
    const events=dropped ? this.events.slice(index).concat(this.events.slice(0,index)) : this.events
    this.events=[]
    this.count=0
    return {events,dropped}
  }
}
