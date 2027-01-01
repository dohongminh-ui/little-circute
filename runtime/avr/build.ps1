param(
  [string]$ArduinoCLI,
  [string]$Packages = "$env:LOCALAPPDATA/Arduino15/packages/arduino",
  [string]$CoreVersion = '1.8.8',
  [string]$ToolVersion = '7.3.0-atmel3.6.1-arduino7'
)
$ErrorActionPreference = 'Stop'
$bin = "$Packages/tools/avr-gcc/$ToolVersion/bin"
$core = "$Packages/hardware/avr/$CoreVersion"
$out = "$PSScriptRoot/../node_modules/avr-build"
New-Item -ItemType Directory -Force $out | Out-Null
if ($ArduinoCLI) {
  foreach ($file in Get-ChildItem "$PSScriptRoot/firmware/*.ino") {
    $sketch = "$out/$($file.BaseName)"
    New-Item -ItemType Directory -Force $sketch | Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $sketch
    & $ArduinoCLI compile --fqbn arduino:avr:uno --output-dir "$sketch/build" $sketch
    if ($LASTEXITCODE) { throw 'Arduino CLI build failed' }
    Copy-Item -LiteralPath "$sketch/build/$($file.Name).hex" -Destination ($file.FullName -replace '\.ino$','.hex')
  }
  return
}
$flags = @('-Os','-flto','-mmcu=atmega328p','-DF_CPU=16000000UL','-DARDUINO=10819',
  '-DARDUINO_ARCH_AVR','-DARDUINO_AVR_UNO',"-I$core/cores/arduino","-I$core/variants/standard",
  '-ffunction-sections','-fdata-sections')
$cpp = @('-std=gnu++11','-fno-exceptions','-fno-threadsafe-statics')
function Invoke-AvrTool($tool, $options) {
  & "$bin/avr-$tool.exe" @options
  if ($LASTEXITCODE) { throw "$tool failed" }
}
$objects = foreach ($file in Get-ChildItem "$core/cores/arduino/*" -Include *.cpp,*.c,*.S) {
  $obj = "$out/$($file.Name).o"
  $extra = if ($file.Extension -eq '.cpp') { $cpp } else { '-std=gnu11' }
  Invoke-AvrTool gcc ($flags + $extra + @('-c',$file.FullName,'-o',$obj))
  $obj
}
foreach ($file in Get-ChildItem "$PSScriptRoot/firmware/*.ino") {
  $elf = "$out/$($file.BaseName).elf"
  Invoke-AvrTool 'g++' ($flags + $cpp + @('-x','c++','-include','Arduino.h',$file.FullName,'-x','none') + $objects + @('-Wl,--gc-sections','-lm','-o',$elf))
  Invoke-AvrTool objcopy @('-O','ihex','-R','.eeprom',$elf,($file.FullName -replace '\.ino$','.hex'))
}
