import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { botService } from "./bot-service";
import { logger } from "./logger";

export function createWsServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    logger.info("WebSocket client connected");

    const status = botService.getStatus();
    ws.send(JSON.stringify({ type: "status", running: status.running }));
    ws.send(JSON.stringify({
      type: "volume",
      data: {
        wallVolume: status.wallVolume,
        phaseVolume: status.phaseVolume,
        totalVolume: status.totalVolume,
      },
    }));

    const recentLogs = botService.getLogs().slice(-50);
    for (const entry of recentLogs) {
      ws.send(JSON.stringify({ type: "log", message: entry.message }));
    }

    const removeListener = botService.addListener((event) => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify(event));
        } catch (err) {
          logger.error({ err }, "Failed to send WS event");
        }
      }
    });

    ws.on("close", () => {
      removeListener();
      logger.info("WebSocket client disconnected");
    });

    ws.on("error", (err) => {
      logger.error({ err }, "WebSocket error");
      removeListener();
    });
  });

  return wss;
}
