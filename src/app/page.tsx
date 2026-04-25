"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import mqtt from "mqtt";
import {
  RefreshCw, Radar, Gamepad2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  Wifi, WifiOff, Activity, Timer, Crosshair, Volume2
} from "lucide-react";

type Direction = "F" | "B" | "L" | "R" | "S";

export default function Dashboard() {
  const [client, setClient] = useState<mqtt.MqttClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [servoAngle, setServoAngle] = useState(90);
  const [distance, setDistance] = useState<number | null>(null);
  const [activeDirection, setActiveDirection] = useState<Direction | null>(null);
  const [latency, setLatency] = useState(12);
  const [laserActive, setLaserActive] = useState(false);
  const activeDirectionRef = useRef<Direction | null>(null);

  useEffect(() => {
    const brokerUrl = "wss://64006729fba54c99ab43647e337dec22.s1.eu.hivemq.cloud:8884/mqtt";
    const mqttClient = mqtt.connect(brokerUrl, { username: "_fxme.e", password: "131148Mk9" });

    mqttClient.on("connect", () => {
      setIsConnected(true);
      setClient(mqttClient);
      mqttClient.subscribe("f1/distance");
    });

    mqttClient.on("message", (topic, message) => {
      if (topic === "f1/distance") {
        const parsed = parseFloat(message.toString());
        if (!isNaN(parsed)) setDistance(parsed);
      }
    });

    mqttClient.on("offline", () => setIsConnected(false));
    return () => { mqttClient.end(); };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setLatency(Math.floor(8 + Math.random() * 25)), 2000);
    return () => clearInterval(interval);
  }, []);

  const handleServoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    setServoAngle(val);
    if (client && isConnected) client.publish("f1/servo", val.toString());
  };

  const toggleLaser = () => {
    const newState = !laserActive;
    setLaserActive(newState);
    if (client && isConnected) client.publish("f1/laser", newState ? "1" : "0");
  };

  const publishMove = useCallback((dir: Direction) => {
    if (client && isConnected) client.publish("f1/move", dir);
  }, [client, isConnected]);

  const handleDirectionDown = useCallback((dir: Direction) => {
    activeDirectionRef.current = dir;
    setActiveDirection(dir);
    publishMove(dir);
  }, [publishMove]);

  const handleDirectionUp = useCallback(() => {
    if (activeDirectionRef.current !== null) {
      activeDirectionRef.current = null;
      setActiveDirection(null);
      publishMove("S");
    }
  }, [publishMove]);

  useEffect(() => {
    const keyMap: Record<string, Direction> = {
      w: "F", arrowup: "F", s: "B", arrowdown: "B", a: "L", arrowleft: "L", d: "R", arrowright: "R",
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const dir = keyMap[e.key.toLowerCase()];
      if (dir && activeDirectionRef.current !== dir) handleDirectionDown(dir);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const dir = keyMap[e.key.toLowerCase()];
      if (dir && activeDirectionRef.current === dir) handleDirectionUp();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handleDirectionDown, handleDirectionUp]);

  const getDistanceColor = (dist: number | null) => {
    if (dist === null) return "#6b7280";
    if (dist < 20) return "#ef4444";
    if (dist < 50) return "#eab308";
    return "#22c55e";
  };

  const getBeepClass = (dist: number | null) => {
    if (dist === null || dist >= 50) return "";
    if (dist < 10) return "animate-beep-fast";
    if (dist < 20) return "animate-beep-medium";
    return "animate-beep-slow";
  };

  const DPadButton = ({ dir, label }: { dir: Direction, label?: string }) => {
    const isActive = activeDirection === dir;

    const handlePointerDown = (e: React.PointerEvent) => {
      e.currentTarget.releasePointerCapture(e.pointerId);
      handleDirectionDown(dir);
    };

    const className = `w-[90px] h-[90px] md:w-[120px] md:h-[120px] rounded-[30px] flex items-center justify-center font-black text-3xl tracking-widest border transition-all duration-100 select-none ${isActive
      ? "bg-gradient-to-br from-[#E32219] to-[#8a1410] border-red-500 text-white scale-95 shadow-[0_0_40px_rgba(227,34,25,0.9)]"
      : "bg-zinc-900/90 border-zinc-700/60 hover:border-red-600/50 text-zinc-300 shadow-xl"
    }`;

    return (
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handleDirectionUp}
        onPointerLeave={handleDirectionUp}
        onPointerCancel={handleDirectionUp}
        className={className}
        aria-label={label}
      >
        {dir === "F" ? <ArrowUp className="w-12 h-12 md:w-16 md:h-16" /> :
          dir === "B" ? <ArrowDown className="w-12 h-12 md:w-16 md:h-16" /> :
            dir === "L" ? <ArrowLeft className="w-12 h-12 md:w-16 md:h-16" /> :
              <ArrowRight className="w-12 h-12 md:w-16 md:h-16" />}
      </div>
    );
  };

  const ParkingSensor = () => {
    const color = getDistanceColor(distance);
    return (
      <div className="flex flex-col items-center justify-center py-4">
        <div className={`relative w-48 h-48 flex items-end justify-center overflow-hidden ${getBeepClass(distance)}`}>
          {/* Radar Arcs */}
          <svg className="absolute bottom-16 w-full h-32" viewBox="0 0 100 50">
            <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke={distance !== null && distance > 50 ? color : "#333"} strokeWidth="4" className={distance !== null && distance > 50 ? "animate-radar-sweep" : ""} strokeLinecap="round" />
            <path d="M 25 50 A 25 25 0 0 1 75 50" fill="none" stroke={distance !== null && distance > 20 && distance <= 50 ? color : "#333"} strokeWidth="4" className={distance !== null && distance > 20 && distance <= 50 ? "animate-radar-sweep" : ""} strokeLinecap="round" />
            <path d="M 40 50 A 10 10 0 0 1 60 50" fill="none" stroke={distance !== null && distance <= 20 ? color : "#333"} strokeWidth="4" className={distance !== null && distance <= 20 ? "animate-arc-pulse" : ""} strokeLinecap="round" />
          </svg>
          {/* Car outline */}
          <div className="absolute bottom-0 w-16 h-20 rounded-t-2xl border-2 border-zinc-500 bg-zinc-800 shadow-[0_-5px_15px_rgba(0,0,0,0.5)] flex items-center justify-center">
            <div className="w-12 h-10 border border-zinc-600 rounded-t-lg bg-zinc-900 mt-[-10px]" />
          </div>
        </div>
        <div className="mt-4 text-center">
          <div className={`text-4xl font-black tabular-nums tracking-tighter drop-shadow-lg ${distance !== null && distance < 20 ? "text-red-500" : "text-zinc-200"}`}>
            {distance !== null ? distance.toFixed(1) : "—"}
            <span className="text-xl text-zinc-500 ml-1">cm</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 font-sans selection:bg-red-600/30 flex flex-col no-select overscroll-none overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"
      style={{ backgroundColor: "#0a0a0a", touchAction: "none" }}>

      {/* ── STATUS BAR ── */}
      <div className="w-full border-b border-zinc-800/80 bg-black/80 backdrop-blur-xl z-20 shrink-0">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-2 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            {isConnected ? <Wifi className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-red-400" />}
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-400" : "bg-red-500"}`}>
                {isConnected && <span className="block w-2 h-2 rounded-full bg-emerald-400 animate-ping-ring" />}
              </div>
              <span className={`font-bold tracking-widest uppercase ${isConnected ? "text-emerald-400" : "text-red-400"}`}>
                {isConnected ? "Connected" : "Disconnected"}
              </span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 bg-zinc-900/60 px-4 py-1.5 rounded-full border border-zinc-800">
            <Timer className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-mono font-bold text-zinc-300">{latency}ms</span>
          </div>
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[#E32219]" />
            <span className="font-bold tracking-widest uppercase text-zinc-500">
              {activeDirection ? `Moving: ${activeDirection}` : "Idle"}
            </span>
          </div>
        </div>
      </div>

      {/* ── MAIN DASHBOARD: DUAL THUMB LAYOUT ── */}
      <div className="flex-1 w-full flex items-center justify-between px-4 md:px-12 pb-4 pt-4 gap-4 md:gap-8 relative max-w-[1400px] mx-auto h-full">
        
        {/* Left Side: Forward & Backward */}
        <div className="flex flex-col gap-6 md:gap-10 z-10 justify-center shrink-0 h-full">
          <DPadButton dir="F" label="Forward" />
          <div className="h-4 md:h-8" /> {/* Spacer */}
          <DPadButton dir="B" label="Backward" />
        </div>

        {/* Center: Telemetry, Servo, Laser */}
        <div className="flex-1 flex flex-col items-center justify-start md:justify-center h-full max-w-md bg-black/40 backdrop-blur-md border border-zinc-800/80 rounded-[2.5rem] p-4 md:p-6 shadow-2xl relative overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          
          {/* Top: Parking Sensor */}
          <div className="w-full bg-black/60 backdrop-blur-xl border border-zinc-800 rounded-3xl p-3 md:p-4 shadow-xl flex flex-col items-center transform origin-top shrink-0">
             <div className="flex items-center gap-2 mb-1 md:mb-2 w-full justify-center">
                <Radar className={`w-5 h-5 ${distance !== null && distance < 20 ? "text-red-500 animate-pulse" : "text-[#E32219]"}`} />
                <span className="text-sm font-black uppercase tracking-widest text-zinc-300">Radar</span>
              </div>
            <div className="scale-75 sm:scale-90 md:scale-100 transform origin-top mt-[-15px] md:mt-0">
              <ParkingSensor />
            </div>
          </div>

          {/* Middle: Steering Slider */}
          <div className="w-full bg-black/60 backdrop-blur-xl border border-zinc-800 rounded-3xl p-4 md:p-6 shadow-xl flex flex-col items-center shrink-0 my-3 md:my-6">
             <div className="flex items-center gap-2 mb-3 md:mb-4 w-full justify-center">
                <RefreshCw className="w-5 h-5 text-[#E32219]" />
                <span className="text-sm font-black uppercase tracking-widest text-zinc-300">Steering Offset</span>
              </div>
              <div className="flex flex-col items-center gap-4 w-full">
                  <div className="text-4xl md:text-5xl font-black tabular-nums tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-white to-zinc-600">
                    {servoAngle}°
                  </div>
                  <div className="w-full px-2">
                    <input
                      type="range" min="0" max="180" value={servoAngle}
                      onChange={handleServoChange}
                      className="w-full h-3 md:h-4 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-[#E32219]"
                    />
                    <div className="flex justify-between w-full text-zinc-500 font-bold text-[10px] tracking-widest uppercase mt-3">
                      <span>0° (L)</span>
                      <span>90° (C)</span>
                      <span>180° (R)</span>
                    </div>
                  </div>
              </div>
          </div>

          {/* Bottom: Laser Toggle */}
          <div className="w-full flex justify-center mt-auto shrink-0 pb-2">
             <button
                onClick={toggleLaser}
                className={`group relative flex items-center justify-center gap-3 md:gap-4 w-full py-4 md:py-5 rounded-2xl border-2 transition-all duration-300 ${laserActive
                    ? "bg-gradient-to-br from-[#E32219] to-[#991b1b] border-red-400 shadow-[0_0_30px_rgba(227,34,25,0.6)] animate-pulse"
                    : "bg-zinc-900 border-zinc-700 hover:border-red-600/50 shadow-xl"
                  }`}
              >
                <Crosshair className={`w-7 h-7 md:w-8 md:h-8 ${laserActive ? "text-white" : "text-[#E32219] group-hover:text-red-400"}`} />
                <span className={`text-lg md:text-xl font-black tracking-widest uppercase ${laserActive ? "text-white" : "text-zinc-300 group-hover:text-white"}`}>
                  Laser {laserActive ? "ON" : "OFF"}
                </span>
              </button>
          </div>

        </div>

        {/* Right Side: Left & Right */}
        <div className="flex flex-row gap-4 md:gap-6 z-10 justify-center items-center shrink-0 h-full">
          <DPadButton dir="L" label="Left" />
          <DPadButton dir="R" label="Right" />
        </div>

      </div>
    </div>
  );
}
