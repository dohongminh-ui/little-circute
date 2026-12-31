// Working sketches for the three shared fixtures. The game owns scoring.
export const lampSketch = `
void setup() { pinMode(9, OUTPUT); }
void loop() {
  int light = analogRead(A0);
  digitalWrite(9, light > 600);
  delay(100);
}
`

export const plantSketch = `
void setup() { pinMode(6, OUTPUT); }
void loop() {
  int moisture = analogRead(A2);
  digitalWrite(6, moisture < 300);
  delay(100);
}
`

export const binSketch = `#include <Servo.h>
Servo lid;
void setup() { lid.attach(5); }
void loop() {
  int cm = readCm(7, 8);
  lid.write(cm < 20 ? 80 : 0);
  delay(100);
}
`
