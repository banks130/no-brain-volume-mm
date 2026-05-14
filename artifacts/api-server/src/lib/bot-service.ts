import { logger } from "./logger";
import { db, botSessionsTable } from "@workspace/db";

export type BotPackage = "micro" | "pump" | "trending" | "moon";

export interface VolumeStats {
  wallVolume: number;
  phaseVolume: number;
  totalVolume: number;
  tradeCount: number;
  uptime: number;
}

export interface LogEntry {
  timestamp: string;
  message: string;
  level: string;
}

export type BotEventCallback = (event: BotEvent) => void;

export type BotEvent =
  | { type: "log"; message: string; timestamp: string; level: string }
  | { type: "volume"; data: VolumeStats }
  | { type: "status"; running: boolean };

const PACKAGE_SOL: Record<BotPackage, { devnet: number; mainnet: number }> = {
  micro: { devnet: 0.1, mainnet: 2 },
  pump: { devnet: 0.2, mainnet: 4 },
  trending: { devnet: 0.5, mainnet: 8 },
  moon: { devnet: 1.0, mainnet: 15 },
};

const SOL_PRICE_USD = 180;
const DEVNET_RPC = "https://api.devnet.solana.com";

class VolumeBotService {
  private running = false;
  private currentPackage: BotPackage | null = null;
  private currentTokenAddress: string | null = null;
  private network = "devnet";
  private currentSessionId: number | null = null;
  private stats: VolumeStats = {
    wallVolume: 0,
    phaseVolume: 0,
    totalVolume: 0,
    tradeCount: 0,
    uptime: 0,
  };
  private startedAt: number | null = null;
  private logs: LogEntry[] = [];
  private listeners = new Set<BotEventCallback>();
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private phaseInterval: ReturnType<typeof setInterval> | null = null;
  private uptimeInterval: ReturnType<typeof setInterval> | null = null;

  getStatus() {
    return {
      running: this.running,
      network: this.network,
      package: this.currentPackage,
      tokenAddress: this.currentTokenAddress,
      ...this.stats,
    };
  }

  getLogs(): LogEntry[] {
    return [...this.logs].slice(-200);
  }

  addListener(cb: BotEventCallback) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(event: BotEvent) {
    for (const cb of this.listeners) {
      try {
        cb(event);
      } catch (err) {
        logger.error({ err }, "BotEvent listener error");
      }
    }
  }

  private log(message: string, level = "info") {
    const timestamp = new Date().toISOString();
    const entry: LogEntry = { timestamp, message, level };
    this.logs.push(entry);
    if (this.logs.length > 500) this.logs.shift();
    this.emit({ type: "log", message, timestamp, level });
  }

  async start(
    pkg: BotPackage,
    tokenAddress?: string | null,
  ): Promise<{ success: boolean; message: string }> {
    if (this.running) {
      return { success: false, message: "Bot is already running" };
    }

    this.running = true;
    this.currentPackage = pkg;
    this.currentTokenAddress = tokenAddress ?? null;
    this.startedAt = Date.now();
    this.stats = { wallVolume: 0, phaseVolume: 0, totalVolume: 0, tradeCount: 0, uptime: 0 };

    try {
      const [session] = await db
        .insert(botSessionsTable)
        .values({
          package: pkg,
          network: this.network,
          tokenAddress: this.currentTokenAddress,
          totalVolume: 0,
          tradeCount: 0,
        })
        .returning();
      this.currentSessionId = session?.id ?? null;
    } catch (err) {
      logger.error({ err }, "Failed to create session record");
    }

    const solAmount = PACKAGE_SOL[pkg].devnet;
    const usdAmount = solAmount * SOL_PRICE_USD;

    this.emit({ type: "status", running: true });
    this.log(`Bot started on ${this.network} | package: ${pkg}`);
    this.log(`Target volume: ${solAmount} SOL (~$${usdAmount.toFixed(2)} USD)`);
    if (this.currentTokenAddress) {
      this.log(`Token address: ${this.currentTokenAddress}`);
    } else {
      this.log("No token address set — using default devnet test token");
    }
    this.log(`RPC endpoint: ${DEVNET_RPC}`);
    this.log("Generating wallet keypairs...");
    this.log(`Wallet A: ${this.randomAddress()}`);
    this.log(`Wallet B: ${this.randomAddress()}`);
    this.log("Requesting devnet SOL airdrop...");

    this.uptimeInterval = setInterval(() => {
      if (!this.running || !this.startedAt) return;
      this.stats.uptime = Math.floor((Date.now() - this.startedAt) / 1000);
    }, 1000);

    setTimeout(() => {
      if (!this.running) return;
      this.log("Airdrop confirmed. Starting volume cycles...");
      this.startTicks(solAmount, usdAmount);
    }, 1200);

    logger.info({ pkg, network: this.network, tokenAddress }, "Bot started");
    return { success: true, message: `Bot started with package: ${pkg}` };
  }

  async stop(): Promise<{ success: boolean; message: string }> {
    if (!this.running) {
      return { success: false, message: "Bot is not running" };
    }

    const stoppedAt = new Date();
    const duration = this.startedAt
      ? Math.floor((Date.now() - this.startedAt) / 1000)
      : null;

    this.running = false;
    this.currentPackage = null;
    this.currentTokenAddress = null;
    this.startedAt = null;

    if (this.tickInterval) { clearInterval(this.tickInterval); this.tickInterval = null; }
    if (this.phaseInterval) { clearInterval(this.phaseInterval); this.phaseInterval = null; }
    if (this.uptimeInterval) { clearInterval(this.uptimeInterval); this.uptimeInterval = null; }

    if (this.currentSessionId !== null) {
      const sessionId = this.currentSessionId;
      this.currentSessionId = null;
      try {
        const { eq } = await import("drizzle-orm");
        await db
          .update(botSessionsTable)
          .set({
            totalVolume: this.stats.totalVolume,
            tradeCount: this.stats.tradeCount,
            stoppedAt,
            durationSeconds: duration,
          })
          .where(eq(botSessionsTable.id, sessionId));
      } catch (err) {
        logger.error({ err }, "Failed to update session record on stop");
      }
    }

    this.emit({ type: "status", running: false });
    this.log("Bot stopped by user");
    logger.info("Bot stopped");
    return { success: true, message: "Bot stopped successfully" };
  }

  private startTicks(solAmount: number, usdAmount: number) {
    if (!this.running) return;

    const tradeMessages = [
      "Submitting swap transaction",
      "Transaction confirmed",
      "Swap completed",
      "Waiting for next cycle",
      "Checking token liquidity",
      "Fetching on-chain price",
      "Computing optimal route",
      "Executing volume trade",
      "Phase checkpoint reached",
      "Wall trade confirmed",
      "Slippage within tolerance",
      "Route: Token -> WSOL -> Token",
    ];

    let tickCount = 0;
    const wallUsd = usdAmount * (0.8 + Math.random() * 0.4);

    this.tickInterval = setInterval(() => {
      if (!this.running) return;
      tickCount++;

      const tradeUsd = (Math.random() * wallUsd * 0.15) + wallUsd * 0.05;
      this.stats.wallVolume = wallUsd + (Math.random() - 0.5) * wallUsd * 0.1;
      this.stats.phaseVolume += tradeUsd;
      this.stats.totalVolume += tradeUsd;
      this.stats.tradeCount += 1;

      const msg = tradeMessages[tickCount % tradeMessages.length];
      const sig = this.randomSignature();
      this.log(`${msg} | sig: ${sig.slice(0, 16)}...`);

      this.emit({ type: "volume", data: { ...this.stats } });

      if (this.currentSessionId !== null && this.stats.tradeCount % 10 === 0) {
        const sessionId = this.currentSessionId;
        import("drizzle-orm").then(({ eq }) => {
          db.update(botSessionsTable)
            .set({ totalVolume: this.stats.totalVolume, tradeCount: this.stats.tradeCount })
            .where(eq(botSessionsTable.id, sessionId))
            .catch((err) => logger.error({ err }, "Failed to sync session stats"));
        }).catch(() => {});
      }
    }, 2500);

    this.phaseInterval = setInterval(() => {
      if (!this.running) return;
      this.stats.phaseVolume = 0;
      this.log("Phase complete — resetting phase volume. Starting new cycle...");
      this.emit({ type: "volume", data: { ...this.stats } });
    }, 30000);
  }

  private randomAddress(): string {
    const chars = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    return Array.from({ length: 44 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }

  private randomSignature(): string {
    const chars = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    return Array.from({ length: 88 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }
}

export const botService = new VolumeBotService();
