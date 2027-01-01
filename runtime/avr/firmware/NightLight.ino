void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(9600);
}
void loop() {
  int light = analogRead(A0);
  digitalWrite(9, light > 600);
  Serial.println(light);
  delay(100);
}
