import { basicSetup } from 'codemirror'
import { EditorView, Decoration, keymap, lineNumbers, GutterMarker, gutterLineClass } from '@codemirror/view'
import { StateEffect, StateField, EditorState, RangeSet } from '@codemirror/state'
import { cpp } from '@codemirror/lang-cpp'
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { setDiagnostics } from '@codemirror/lint'
import { autocompletion } from '@codemirror/autocomplete'
import { indentWithTab } from '@codemirror/commands'

const signatures = [
  'pinMode(pin, mode)','analogRead(pin)','digitalRead(pin)','digitalWrite(pin, value)',
  'analogWrite(pin, duty)','delay(ms)','millis()','Serial.begin(baud)','Serial.print(value)',
  'Serial.println(value)','readCm(trigger, echo)','map(value, fromLow, fromHigh, toLow, toHigh)',
  'constrain(value, low, high)','random(max)','randomSeed(seed)','min(a, b)','max(a, b)',
  'abs(value)','sqrt(value)','round(value)','pow(base, exponent)'
].map(detail=>({label:detail.split('(')[0],detail,type:'function'}))
const highlight = StateEffect.define()
const changeStops=StateEffect.define()
const marker=new class extends GutterMarker { elementClass='breakMark' }()
const stops=StateField.define({
  create:()=>[],
  update(lines,tr) {
    if (tr.docChanged) return []
    return tr.effects.find(e=>e.is(changeStops))?.value ?? lines
  },
  provide:field=>gutterLineClass.compute([field],state=>RangeSet.of(
    state.field(field).map(n=>marker.range(state.doc.line(n).from)),true))
})
const line = StateField.define({
  create:()=>Decoration.none,
  update(value,tr) {
    for (const e of tr.effects) if (e.is(highlight)) {
      return e.value == null ? Decoration.none :
        Decoration.set([Decoration.line({class:'execution'}).range(tr.state.doc.lineAt(e.value).from)])
    }
    return tr.docChanged ? Decoration.none : value
  },
  provide: f=>EditorView.decorations.from(f)
})
const colors = HighlightStyle.define([
  {tag:t.comment,color:'#88a99b',fontStyle:'italic'},
  {tag:[t.typeName,t.keyword,t.bool],color:'#f4ab80'},
  {tag:[t.function(t.variableName),t.function(t.propertyName)],color:'#82dcba'},
  {tag:[t.string,t.number,t.constant(t.variableName)],color:'#efcf83'},
  {tag:[t.operator,t.propertyName],color:'#aaceeb'}
])

/** Mount the offline C++ editor and expose draft and diagnostic controls. */
export function createEditor(parent,doc,onChange,onStops) {
  function toggle(pos=view.state.selection.main.head) {
    const number=view.state.doc.lineAt(pos).number
    const lines=new Set(view.state.field(stops))
    if (!lines.delete(number)) lines.add(number)
    view.dispatch({effects:changeStops.of([...lines])})
    onStops([...lines])
    return true
  }
  const extensions=[
    stops,lineNumbers({domEventHandlers:{mousedown:(_,block)=>toggle(block.from)}}),
    keymap.of([{key:'F9',run:()=>toggle()}]),
    basicSetup,cpp(),line,syntaxHighlighting(colors),EditorView.darkTheme.of(true),
    EditorState.tabSize.of(2), keymap.of([indentWithTab]),
    EditorView.contentAttributes.of({'aria-label':'Arduino sketch'}),
    autocompletion({override:[context=>{
      const word = context.matchBefore(/[\w.]+/)
      if (!word && !context.explicit) return null
      return {from:word?.from ?? context.pos, options:signatures}
    }]}),
    EditorView.updateListener.of(update=>{
      if (update.docChanged) onChange(update.state.doc.toString())
      if (update.docChanged || update.selectionSet) {
        const pos = update.state.selection.main.head
        const row = update.state.doc.lineAt(pos)
        document.querySelector('#cursor').textContent = 'Ln '+row.number+'   Col '+(pos-row.from+1)
      }
    })
  ]
  const view = new EditorView({parent,doc,extensions})
  let marked = null
  function mark(location,scroll=false) {
    const pos = location?.start ?? null
    if (pos === marked && !scroll) return
    marked = pos
    const effects = [highlight.of(pos)]
    if (scroll && pos != null) effects.push(EditorView.scrollIntoView(pos))
    view.dispatch({effects})
  }
  return {
    toggle,breakpoints:()=>view.state.field(stops),
    source:()=>view.state.doc.toString(),
    snapshot:()=>view.state,
    replace(text,saved) {
      marked=null
      view.setState(saved ?? EditorState.create({doc:text,extensions}))
    },
    diagnose(issues) {
      view.dispatch(setDiagnostics(view.state,issues.map(d=>({
        from:d.start,to:d.end,severity:d.severity,message:d.message
      }))))
    },
    goto(pos) {
      view.dispatch({selection:{anchor:pos},scrollIntoView:true})
      view.focus()
    },
    mark,resize:()=>view.requestMeasure()
  }
}
