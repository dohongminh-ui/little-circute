# Little Circuit / Night light
Open index.html in a WebGL 2 browser. All code and textures are local. The bundled HTML also runs offline on its own.

Drag the mat to orbit, right drag to pan, scroll to zoom. Click parts to inspect them and drag to rotate. Escape returns. The yellow jumper can switch between two analog pins. In Sketch, change the input, comparison or threshold and apply. Move the room slider to try the new program.

This educational puzzle is a behavioral model. Board geometry, component spacing and the sensor response are illustrative. It is not a wiring guide, electrical simulator or Arduino compiler.

## Source
Edit main.js (Three.js scene and game rules) or frame.html (interface). Install with npm ci, then run node build.cjs to bundle a new index.html. No backend or keys.
