/** Uno limits shared by static checks, board reads and the simulation adapter. */
export const pwmPins = Object.freeze([3, 5, 6, 9, 10, 11])
export const distanceKey = (trigger, echo) => trigger + ':' + echo
export const validReading = Object.freeze({
  analog: n => Number.isInteger(n) && n >= 0 && n <= 1023,
  digital: n => [false, true, 0, 1].includes(n),
  distanceCm: n => Number.isFinite(n) && n >= 0 && n <= 32767
})
