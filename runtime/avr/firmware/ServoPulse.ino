void setup() {
  pinMode(9, OUTPUT);
  // Fast PWM, TOP = ICR1, prescale 8. Each count takes half a microsecond.
  TCCR1A = _BV(COM1A1) | _BV(WGM11);
  TCCR1B = _BV(WGM13) | _BV(WGM12) | _BV(CS11);
  ICR1 = 39999;
}
void loop() {
  OCR1A = 2000 + analogRead(A0) * 2000L / 1023;
  delay(20);
}
