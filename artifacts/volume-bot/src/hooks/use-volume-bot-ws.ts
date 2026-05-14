import { useEffect, useRef } from "react";

type WsMessage =
  | { type: "log"; message: string; timestamp: string; level: string }
  | { type: "volume"; data: { wallVolume: number; phaseVolume: number; totalVolume: number } }
  | { type: "status"; running: boolean };

export function useVolumeBotWs(options: {
  onLog?: (log: { message: string; timestamp: string; level: string }) => void;
  onVolume?: (volume: { wallVolume: number; phaseVolume: number; totalVolume: number }) => void;
  onStatus?: (running: boolean) => void;
}) {
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    
    function connect() {
      const wsUrl = window.location.origin.replace(/^http/, "ws") + "/ws";
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WsMessage;
          if (msg.type === "log" && options.onLog) {
            options.onLog({ message: msg.message, timestamp: msg.timestamp, level: msg.level });
          } else if (msg.type === "volume" && options.onVolume) {
            options.onVolume(msg.data);
          } else if (msg.type === "status" && options.onStatus) {
            options.onStatus(msg.running);
          }
        } catch (e) {
          console.error("Failed to parse WS message", e);
        }
      };

      ws.onclose = () => {
        reconnectTimeout = setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [options.onLog, options.onVolume, options.onStatus]);
}
