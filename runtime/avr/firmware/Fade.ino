void setup() { pinMode(6, OUTPUT); }
void loop() {
  analogWrite(6, analogRead(A1) / 4);
  delay(20);
}
