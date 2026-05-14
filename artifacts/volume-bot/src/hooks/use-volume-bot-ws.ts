import { useEffect, useRef } from "react";
import type { LogEntry } from "@workspace/api-client-react";

type VolumeData = {
  wallVolume: number;
  phaseVolume: number;
  totalVolume: number;
  tradeCount: number;
  uptime: number;
};

type WsMessage =
  | { type: "log"; message: string; timestamp: string; level: string }
  | { type: "volume"; data: VolumeData }
  | { type: "status"; running: boolean };

export function useVolumeBotWs(options: {
  onLog?: (log: LogEntry) => void;
  onVolume?: (volume: VolumeData) => void;
  onStatus?: (running: boolean) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}) {
  const wsRef = useRef<WebSocket | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    let active = true;

    function connect() {
      if (!active) return;
      const wsUrl = window.location.origin.replace(/^http/, "ws") + "/ws";
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        optionsRef.current.onConnect?.();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WsMessage;
          if (msg.type === "log" && optionsRef.current.onLog) {
            optionsRef.current.onLog({
              message: msg.message,
              timestamp: msg.timestamp ?? new Date().toISOString(),
              level: msg.level ?? "info",
            });
          } else if (msg.type === "volume" && optionsRef.current.onVolume) {
            optionsRef.current.onVolume(msg.data);
          } else if (msg.type === "status" && optionsRef.current.onStatus) {
            optionsRef.current.onStatus(msg.running);
          }
        } catch (e) {
          console.error("Failed to parse WS message", e);
        }
      };

      ws.onclose = () => {
        optionsRef.current.onDisconnect?.();
        if (active) {
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      active = false;
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);
}
