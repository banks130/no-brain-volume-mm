import { Router, type IRouter } from "express";
import { db, botSessionsTable } from "@workspace/db";
import { desc, eq, sum, count } from "drizzle-orm";
import { ListSessionsResponse, GetSessionParams, GetSessionResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sessions", async (_req, res): Promise<void> => {
  const sessions = await db
    .select()
    .from(botSessionsTable)
    .orderBy(desc(botSessionsTable.startedAt))
    .limit(100);

  const [agg] = await db
    .select({
      totalVolume: sum(botSessionsTable.totalVolume),
      totalTrades: sum(botSessionsTable.tradeCount),
      totalSessions: count(botSessionsTable.id),
    })
    .from(botSessionsTable);

  res.json(
    ListSessionsResponse.parse({
      sessions: sessions.map((s) => ({
        ...s,
        startedAt: s.startedAt.toISOString(),
        stoppedAt: s.stoppedAt?.toISOString() ?? null,
      })),
      totalVolume: Number(agg?.totalVolume ?? 0),
      totalTrades: Number(agg?.totalTrades ?? 0),
      totalSessions: Number(agg?.totalSessions ?? 0),
    }),
  );
});

router.get("/sessions/:id", async (req, res): Promise<void> => {
  const params = GetSessionParams.safeParse({ id: Number(req.params["id"]) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid session ID" });
    return;
  }

  const [session] = await db
    .select()
    .from(botSessionsTable)
    .where(eq(botSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(
    GetSessionResponse.parse({
      ...session,
      startedAt: session.startedAt.toISOString(),
      stoppedAt: session.stoppedAt?.toISOString() ?? null,
    }),
  );
});

export default router;
