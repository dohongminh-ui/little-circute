# Uno firmware in Code Lab

Open [Code Lab](../playground/dist/index.html) and choose **AVR8js**. The sketch stays suspended until you close the dialog. Pick firmware, press Run and pause to inspect the five most recent edge messages. **+20 ms** advances a paused CPU. Reset restarts the image with the current input controls. Closing discards CPU state. The last selection stays available until page reload.

| Image | Experiment |
| --- | --- |
| Blink | Watch D13 alternate each simulated second. Ignore the brief LOW during pin initialization. |
| Night Light | Set A0 to 600 and press Right once. D9 goes HIGH on the next sample. Serial TX displays a reading about every 100 ms. |
| Fade | Move A1 from 0 to 512. D6 changes from steady LOW to approximately 50% duty. |
| Interrupt | Run, then switch D2 HIGH. D13 toggles only on a rising edge. Return D2 LOW before the next press. |
| Servo pulse | Move A0. Timer 1 changes the D9 high pulse from 1 to 2 ms in a 20 ms period. This measures the signal only. |

## Firmware and bounds

Open HEX accepts flash-only Uno Intel HEX files up to 128 KiB of text with a reset word at address zero and a final EOF record. Supported record types are 00, 01, 02 and 04. The loader checks lengths, checksum, overlap and the 32 KiB flash limit before replacement. These checks cannot identify the target MCU or guarantee correct program behavior. Use an Uno application build without a bootloader.

The [engine](../avr/engine.mjs) runs AVR8js 0.21.2 at 16 MHz with 2 KiB SRAM. Timers 0–2, GPIO B/C/D, ADC and USART0 transmit are connected. The UI drives A0, A1 and D2 and observes D0–D13 outputs. IN describes direction. Each slice runs at most 20 ms plus instruction completion. The worker returns at most 256 edges per slice with an omitted count and the latest 2,048 transmitted characters. Pulse measurements require repeated edges within 25 ms. Slower hosts can take longer than simulated time.

This mode runs precompiled firmware locally. Source stepping belongs to the educational interpreter. No browser compiler, physical upload, ELF debugging, SPI, I²C or EEPROM is included.

## Rebuild from the runtime directory

The five [sketches](../avr/firmware) use Arduino AVR Boards 1.8.8, avr-g++ 7.3.0 (7.3.0-atmel3.6.1-arduino7) and no additional Arduino libraries. The core source and notices are in [ArduinoCore-avr](https://github.com/arduino/ArduinoCore-avr/tree/1.8.8). See [LGPL 2.1](../avr/LGPL-2.1.txt). The timer example uses registers directly.

1. Run `npm ci` to restore the locked dependencies.
2. With a working local Uno installation run `./avr/build.ps1 -ArduinoCLI arduino-cli`. This stages one sketch per folder and compiles for arduino:avr:uno. CLI 1.5.0 could not resolve the local package directory on the test PC. The checked-in images were built with `./avr/build.ps1` using the installed core and compiler directly. Pass `-Packages` for another Arduino packages/arduino path. This direct route expects simple .ino files with functions declared before use.
3. Run `node --test tests/avr.test.mjs` and `npm run lab:test`. The latter rebuilds the standalone page.

The [comparison tests](../tests/avr.test.mjs) use the same sketch source in both engines. Blink allows 2 ms for startup, timer resolution and instruction overhead at the first one-second falling edge. Night Light requires exact D9 agreement after 10 ms at 281, 511, 600, 601 and 854 and exact AVR serial values. The midpoint PWM test permits two percentage points. Servo timing tolerances are 2 µs for period and 3 µs for high time. These are simulated observations, with no claim of physical calibration.
