export function trimSupply(centivolts) {
  return {volts:centivolts / 100, ok:centivolts >= 490 && centivolts <= 510}
}
