import { Router, type IRouter } from "express";
import healthRouter from "./health";
import botRouter from "./bot";
import sessionsRouter from "./sessions";

const router: IRouter = Router();

router.use(healthRouter);
router.use(botRouter);
router.use(sessionsRouter);

export default router;
