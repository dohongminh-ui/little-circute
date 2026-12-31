# Little Circuit · Code Lab 1.0

Double-click [index.html](../playground/dist/index.html). Copy just that file to another computer for an offline demonstration. The app runs the educational Uno R3 interpreter. It never uploads a sketch to hardware or a server.

## Demonstrate Night Light

1. Choose Night Light from the filename menu and press Verify. Run starts a new upload. The simulated light reading starts at 854.
2. Inspect D9 in Pins. The LED is at 100% because 854 is greater than 600. The sketch prints every 500 virtual milliseconds.
3. Move the slider to 600. Use arrow keys for single units. Wait for the next sample. At equality the strict comparison is false. Raise the value to 601 and compare.
4. Pause and open Variables. Change the slider again. The sensor changes immediately, while the sketch variable keeps its old value until the next read. Step completes a statement and highlights the corresponding line. Stepping across delay advances simulated time directly to its deadline.
5. Resume or Stop. Reset clears the board and virtual time. To start debugging from the beginning, press Step on a reset board. Edit the threshold and Run to replace the upload. Verify checks the draft independently. Failed uploads leave the last successful execution intact.

**Demo line.** “Watch the slider and the variable while I pause the board. Moving the slider changes the environment. The sketch only learns that the light changed when it reads A0 again.”

## Instruments

| Example | Control | Observation |
| --- | --- | --- |
| Night Light | A0 light reading | D9 and serial text |
| Blink | Speed selector | D13 toggles each simulated second |
| Fade | Speed selector | D9 PWM brightness rises from zero |
| Button | D2 LOW or HIGH | D9 follows the button |
| Plant Alert | A2 moisture | D6 lights below 300 |
| Smart Bin | Distance in cm on D7 and D8 | D5 requests 80° below 20 cm, otherwise 0° |

The sensor selector also exposes a potentiometer on A1 and switch on D4. Slider changes persist when switching channels. Choose LED and Servo pins separately. Pin conflicts appear below the instruments. The drawing illustrates signal roles. It does not model wire routing, LED current, physical servo travel or game scoring. Other inputs can suspend the program until a supported signal is supplied. Inspect actual commands in Pins.

## Editor and files

- Use Ctrl or Cmd with F for search and replace, Z for undo and Space with Ctrl for API suggestions. Escape then Tab leaves the editor. A− and A+ change code size. Select an entry in Problems to move to the source.
- Hide the bench using the split-panel button. Collapse the console with the chevron. On narrow screens switch between Editor, Bench and Console. Help lists the active execution mode and licenses.
- The active sketch and instrument settings autosave locally where browser storage permits. File URLs can have different storage behavior on different machines. Export before moving, replacing or sharing the file. There is one recovery slot.
- Import and export UTF-8 Arduino source as .ino or use .lclab for a version 1 project with name, engine, board, source, sensor readings and output assignments. Execution state and serial history stay out of saves. Project import validates the format. Verify checks the language. Maximum source size is 64 KiB. Blocked storage leaves manual file export available.

## Build and verify

From the repository root with Node 24 or newer, install the locked development packages once. The prebuilt HTML does not need these tools.

```powershell
npm.cmd --prefix runtime ci
npm.cmd --prefix runtime run build
npm.cmd --prefix runtime test
npm.cmd --prefix runtime run lab:test
```

The [build](../playground/build.mjs) uses esbuild to inline CodeMirror 6, the C++ grammar, the worker, application code, CSS, IBM Plex Mono and Inter. Included packages and local license texts are collected from the bundle inputs. Edit the source files in playground and rebuild the HTML. No CDN or server is needed.

The [browser suite](../playground/lab.spec.mjs) runs Playwright offline against the file URL. It chooses installed Windows Chrome when available. Set LAB_BROWSER to msedge for Edge, or install Playwright Chromium on systems without a supported browser. The core [runtime tests](../tests) run separately. Use another physical device for the remaining portability check.

Code Lab 1.0 includes a small example selector. Full project management, a serial plotter, richer lessons, execution visualization and optional AVR support remain later work.
