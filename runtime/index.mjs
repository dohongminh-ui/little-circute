// Member 3: Arduino runtime module.
// Validates and runs editable programs without any mission-specific scoring or hardcoded pins.
import {FAULTS,UNO_R3,isValidInputPin,isValidOutputPin} from '../shared/contracts.mjs'

export function validateProgram(program,board=UNO_R3){
  const errors=[]
  if(!program||typeof program!=='object')return {valid:false,errors:[{field:'program',message:'Program must be an object.'}]}
  const inputPin=program.inputPin??program.pin
  const outputPin=program.outputPin
  const op=program.op
  const threshold=program.threshold??program.limit
  if(!isValidInputPin(inputPin,board))errors.push({field:'inputPin',message:`Unsupported input pin "${inputPin}".`})
  if(outputPin!=null&&!isValidOutputPin(outputPin,board))errors.push({field:'outputPin',message:`Unsupported output pin "${outputPin}".`})
  if(!board.ops.includes(op))errors.push({field:'op',message:`Operator must be one of ${board.ops.join(', ')}.`})
  if(!Number.isInteger(threshold)||threshold<board.readingMin||threshold>board.readingMax){
    errors.push({field:'threshold',message:`Threshold must be a whole number from ${board.readingMin} to ${board.readingMax}.`})
  }
  return {valid:errors.length===0,errors}
}

export function previewWrite(sketch,reading,outputPin){
  const op=sketch.op
  const threshold=sketch.threshold??sketch.limit
  const high=op==='>'?reading>threshold:reading<threshold
  return {[outputPin]:high}
}

// Member 3 core API: runStep(program, sample) -> { writes, serial, fault }
// Runs valid-but-wrong programs faithfully; propagates missing-signal faults with output kept LOW.
export function runStep(program,sample,board=UNO_R3){
  const check=validateProgram(program,board)
  const inputPin=program?.inputPin??program?.pin
  const outputPin=program?.outputPin
  if(!check.valid){
    return {
      writes:outputPin?{[outputPin]:false}:{},
      serial:`Invalid sketch: ${check.errors[0].message}`,
      fault:FAULTS.INVALID_PROGRAM,
      errors:check.errors
    }
  }
  if(!sample||sample.fault||sample.reading===null||sample.reading===undefined){
    const fault=sample?.fault??FAULTS.PIN_MISMATCH
    return {
      writes:{[outputPin]:false},
      serial:`${inputPin} No signal (${fault})`,
      fault
    }
  }
  const writes=previewWrite(program,sample.reading,outputPin)
  const high=!!writes[outputPin]
  return {
    writes,
    serial:`${inputPin} ${sample.reading} ${outputPin} ${high?'HIGH':'LOW'}`,
    fault:null
  }
}
