volatile bool lit = false;
void toggle() { lit = !lit; }
void setup() {
  pinMode(13, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(2), toggle, RISING);
}
void loop() { digitalWrite(13, lit); }
