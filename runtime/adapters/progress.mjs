import { validate } from '../playground/projects.mjs'
import { FAULTS, isValidInputPin } from '../../shared/contracts.mjs'
import { FIXTURES } from '../../shared/fixtures.mjs'

function validRecord(record) {
  const attempt=record?.state?.attempt
  return typeof record?.projectId==='string' && record.projectId.trim() &&
    Number.isSafeInteger(record.version) && record.version>0 &&
    Number.isSafeInteger(record.revision) && record.revision>=0 &&
    typeof record.state?.collection?.earned==='boolean' &&
    (attempt===null || (typeof attempt==='object' && !Array.isArray(attempt)))
}

/** Create a local edit with the next revision and an isolated, portable Code Lab draft. */
export function nextProgress(previous,draft) {
  if (!validRecord(previous) || previous.revision===Number.MAX_SAFE_INTEGER) {
    throw new RangeError('Expected a valid progress record with room for another revision.')
  }
  const {projectId,version,revision,state}=previous
  let attempt=structuredClone(state.attempt ?? {})
  if (draft===null) {
    delete attempt.codeLab
    if (!Object.keys(attempt).length) attempt=null
  } else attempt.codeLab=validate(draft)
  return {projectId,version,revision:revision+1,state:{collection:{earned:state.collection.earned},attempt}}
}

/** Merge a current GET response. Ignore stale saves, unrelated projects and invalid payloads. */
export function mergeProgress(local,remote) {
  if (!validRecord(local)) throw new TypeError('Invalid local progress record.')
  if (!validRecord(remote) || remote.stale || remote.projectId!==local.projectId ||
      remote.version!==local.version || remote.revision<local.revision) return null
  const {projectId,version,revision}=remote
  const earned=local.state.collection.earned || remote.state.collection.earned
  const source=revision>local.revision ? remote : local
  try {
    const attempt=structuredClone(source.state.attempt)
    if (attempt && Object.hasOwn(attempt,'codeLab')) attempt.codeLab=validate(attempt.codeLab)
    return {projectId,version,revision,state:{collection:{earned},attempt}}
  } catch {
    return null
  }
}

/** Construct Member 4's HintRequest without forwarding source, messages or arbitrary strings. */
export function hintRequest({projectId,version,level=1,fault,wirePin,inputPin}) {
  const known=Object.values(FIXTURES).some(f=>f.projectId===projectId && f.version===version)
  if (!known || ![1,2].includes(level) || ![...Object.values(FAULTS),'WRONG_RULE'].includes(fault)) {
    throw new RangeError('Invalid hint project, level or fault.')
  }
  const request={projectId,version,level,fault}
  for (const [key,pin] of Object.entries({wirePin,inputPin})) {
    if (pin==null) continue
    if (!isValidInputPin(pin)) throw new RangeError('Invalid hint pin.')
    request[key]=pin
  }
  return request
}
