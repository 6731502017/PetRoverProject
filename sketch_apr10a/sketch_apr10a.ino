#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>

// --- Network Settings ---
const char* ssid = "_fxme.e";
const char* password = "131148Mk9";
const char* mqtt_server = "64006729fba54c99ab43647e337dec22.s1.eu.hivemq.cloud";
const char* mqtt_user = "_fxme.e";
const char* mqtt_password = "131148Mk9";

// --- Pins Configuration ---
const int IN1 = 27; const int IN2 = 26;
const int IN3 = 25; const int IN4 = 33;
const int servoPin = 13;
const int trigPin = 5;
const int echoPin = 18;
const int laserPin = 2; 

WiFiClientSecure espClient;
PubSubClient client(espClient);
Servo myServo;
long lastMsg = 0;
char msg[50];

void setup() {
  Serial.begin(115200);
  
  // Motor Setup
  pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT); pinMode(IN4, OUTPUT);
  stopMotors(); 

  // Laser Setup
  pinMode(laserPin, OUTPUT);
  digitalWrite(laserPin, LOW);

  // Sensor & Servo Setup
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  myServo.setPeriodHertz(50);
  myServo.attach(servoPin, 500, 2400);

  setup_wifi();
  espClient.setInsecure(); // Required for HiveMQ Cloud
  client.setServer(mqtt_server, 8883);
  client.setCallback(callback);
}

void setup_wifi() {
  delay(10);
  Serial.print("\nConnecting to ");
  Serial.println(ssid);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected");
}

void callback(char* topic, byte* payload, unsigned int length) {
  String message = "";
  for (int i = 0; i < length; i++) { message += (char)payload[i]; }
  
  // Steering Control
  if (String(topic) == "f1/servo") {
    int angle = message.toInt();
    if (angle >= 0 && angle <= 180) myServo.write(angle);
  }
  
  // Movement Control
  if (String(topic) == "f1/move") {
    if (message == "F") moveForward();
    else if (message == "B") moveBackward();
    else if (message == "L") turnLeft();
    else if (message == "R") turnRight();
    else stopMotors();
  }

  // Laser Control
  if (String(topic) == "f1/laser") {
    digitalWrite(laserPin, (message == "1") ? HIGH : LOW);
  }
}

void moveForward() {
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH); digitalWrite(IN4, LOW);
}
void moveBackward() {
  digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH);
  digitalWrite(IN3, LOW);  digitalWrite(IN4, HIGH);
}
void turnLeft() {
  digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH); 
  digitalWrite(IN3, HIGH); digitalWrite(IN4, LOW); 
}
void turnRight() {
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);  digitalWrite(IN4, HIGH);
}
void stopMotors() {
  digitalWrite(IN1, LOW); digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW); digitalWrite(IN4, LOW);
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Attempting MQTT connection...");
    // Use a unique Client ID to avoid collisions
    String clientId = "ESP32_F1_PetBot_" + String(random(0xffff), HEX);
    if (client.connect(clientId.c_str(), mqtt_user, mqtt_password)) {
      Serial.println("connected");
      client.subscribe("f1/servo");
      client.subscribe("f1/move");
      client.subscribe("f1/laser");
    } else {
      Serial.print("failed, rc=");
      Serial.print(client.state());
      delay(5000);
    }
  }
}

void loop() {
  if (!client.connected()) reconnect();
  client.loop();

  long now = millis();
  // ส่งค่าทุก 1 วินาที (1000ms) เพื่อความเสถียรบน Cloud
  if (now - lastMsg > 1000) {
    lastMsg = now;
    
    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);
    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);
    digitalWrite(trigPin, LOW);
    
    long duration = pulseIn(echoPin, HIGH, 30000);
    int distance = (duration * 0.034 / 2);
    
    // กรองค่าที่ผิดพลาด (0 หรือ มากกว่า 400 ให้ข้ามไป)
    if (distance > 0 && distance < 400) {
        snprintf(msg, 50, "%d", distance);
        bool published = client.publish("f1/distance", msg);
        
        if(published) {
          Serial.print("Distance sent: ");
          Serial.println(msg);
        } else {
          Serial.println("Failed to publish distance");
        }
    }
  }
}