import { Router, type IRouter } from "express";
import { botService } from "../lib/bot-service";
import {
  GetBotStatusResponse,
  StartBotBody,
  StartBotResponse,
  StopBotResponse,
  GetBotLogsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/bot/status", (_req, res): void => {
  const status = botService.getStatus();
  res.json(GetBotStatusResponse.parse(status));
});

router.post("/bot/start", async (req, res): Promise<void> => {
  const parsed = StartBotBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const result = await botService.start(
    parsed.data.package as "micro" | "pump" | "trending" | "moon",
    parsed.data.tokenAddress ?? null,
  );
  res.json(StartBotResponse.parse(result));
});

router.post("/bot/stop", async (_req, res): Promise<void> => {
  const result = await botService.stop();
  res.json(StopBotResponse.parse(result));
});

router.get("/bot/logs", (_req, res): void => {
  const logs = botService.getLogs();
  res.json(GetBotLogsResponse.parse({ logs }));
});

export default router;
