# Little Circuit · Code Lab 2.0

**AVR8js** opens the optional [Uno firmware console](AVR.md). It suspends the editor’s interpreter and starts an independent CPU. Close it to continue the original sketch.

Double-click [index.html](../playground/dist/index.html). Copy just that file to another computer for an offline demonstration. The app runs the educational Uno R3 interpreter. It never uploads a sketch to hardware or a server.

## Debug a decision

Open Night Light, choose **Run**, then **Debug → Explain Execution**. The interpreter records the input and both operands when it evaluates the comparison. At 854 the comparison is true and D9 goes HIGH. Set A0 to 600, wait for the next reading and increase it to 601. Disconnect the sensor in Configure to see why a missing signal suspends the read. A disconnected input has no new comparison.

**Demo line.** “At 600 the lamp stays off because the sketch asks whether the reading is greater than 600. One more unit makes the comparison true. The trace shows exactly when the board sent HIGH to D9.”

- **Breakpoints.** Click a line number, press F9 in the editor or use Breakpoint at the cursor. Choose a line where a statement begins. Execution pauses before that statement. A marker on a blank line or comment never fires. Editing clears the markers. Source links stay disabled while the draft differs from the upload.
- **Stepping.** Into completes the next statement, including one in a helper. Over skips deeper function calls. Out returns to the caller. Loop completes the current iteration. A step can cross a delay and stop on a breakpoint, missing input, error or work limit. Repeat a step if a slice ends early. Resume returns to normal running.
- **Stack & watches.** Add up to 16 read-only names or constant array indices such as `samples[0]`. Values outside the current scope appear unavailable. Watches never run expressions. Watches and breakpoints are local to the open page.
- **Timeline.** Select an event to visit its source. The newest 256 events include comparisons, calls, assignments, branch decisions and waits. A counter indicates omitted history. Only executed operations appear. Inspecting an event leaves the board at the present time.
- **Logic analyzer.** Run Blink and watch D13. At 1,000 ms it falls and at 2,000 ms it rises. The chart retains 2,048 changes and lists the latest 100 below it. Digital HIGH, full PWM duty and a requested 180° command occupy the top of their tracks. A gap indicates no command. The plot represents requests rather than physical motion or individual PWM pulses.

## Explore the sketchbook

The filename menu switches between sketches. **Examples** opens a searchable catalog. Opening a lesson makes an editable copy with the original component settings and a unique name. Beginner view shows a goal, an expected observation and a challenge. Select the view name below the editor to switch to Advanced without changing the program.

Use **Sketchbook** to start a new sketch, rename the current draft or duplicate its source and bench settings. Switching away suspends execution. Returning restores the clock, variables, paused or running state, editor undo history and recorded readings while the page stays open. Closing or refreshing the page ends those simulations.

## Plot a moving average

1. Open **Examples**, search for averaging and choose **Smooth Light**. Press **Run** and select **Plotter**.
2. After four samples, move Light sharply from 854 to zero. Raw drops immediately. Mean reaches zero over four samples. The sketch averages a four-element buffer initialized with zeros.
3. Choose the five-second window, set the vertical range to 0–1023 and enter 600 as a guide. Hold freezes the display while the sketch continues sampling. Hover or focus the graph and use the arrow keys, Home or End to inspect a recorded sample. Select Live to catch up.
4. CSV downloads the visible samples with virtual milliseconds in the first column. Missing values have empty cells. Use Hold first for a fixed interval.

The graph reads completed numeric serial lines. Try `42`, `Light = 854`, `14 22` or `Light:854, Dial:512`. Labels start with a letter and contain up to 32 letters, digits, underscores, dots or hyphens. Use consistent names. The graph shows up to eight series and keeps the latest 1,000 numeric samples from the current run. Non-numeric messages remain in Serial Monitor. Run starts a fresh plot. Clear in Serial Monitor clears both displays.

**Demo line.** “Both curves come from the same sensor. The green line shows the newest sample. The gold one still includes three earlier readings, so it changes more slowly.”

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
| Serial Pair | Light and potentiometer | Two independent traces |
| Smooth Light | Light | Raw samples and a rolling mean |
| Time Check | Speed selector | Serial timestamps at 250 ms intervals |
| Lost Signal | Configure | Repair a mismatch between the wired pin and the sketch |

The table lists defaults. The potentiometer starts on A1 and the switch on D4. Slider changes persist when switching channels. Use **Configure** to remap light, potentiometer and moisture to A0–A5, or the button, switch, distance trigger, echo, LED and Servo to D0–D13. Sensors may be disconnected. Each connected component needs its own pin. PWM requires D3, D5, D6, D9, D10 or D11. Changes apply to the fixture and leave the source intact. Reconnecting a missing input lets the pending read continue.

The drawing illustrates signal roles. It does not model wire routing, LED current, physical servo travel or game scoring. Inspect actual commands in Pins.

## Editor and files

- Use Ctrl or Cmd with F for search and replace, Z for undo and Space with Ctrl for API suggestions. Escape then Tab leaves the editor. A− and A+ change code size. Select an entry in Problems to move to the source.
- Hide the bench using the split-panel button. Collapse the console with the chevron. On narrow screens switch between Editor, Bench and Console. Help lists the active execution mode and licenses.
- The sketchbook autosaves locally where browser storage permits. File URLs can have different storage behavior on different machines. Export each sketch you want to keep before moving the HTML file or clearing browser data. Blocked or full storage leaves manual export available.
- Import and export UTF-8 Arduino source as .ino or use .lclab version 2 for a project with name, engine, board, source, lesson, readings and component assignments. Version 1 files and the earlier single recovery slot use the original sensor pins. If a name already exists, a different incoming draft gets a numbered copy. Execution state and serial history stay out of saves. Import validates the format and pin assignments. Verify checks the language. Maximum source size is 64 KiB.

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

The optional AVR engine remains separate future work. The debugger operates on the educational interpreter only.
