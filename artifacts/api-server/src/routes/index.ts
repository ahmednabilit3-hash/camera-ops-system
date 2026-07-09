import { Router, type IRouter } from "express";
import healthRouter from "./health";
import camerasRouter from "./cameras";
import itDataRouter from "./it-data";
import opsDataRouter from "./ops-data";
import cairoDataRouter from "./cairo-data";
import hotelDataRouter from "./hotel-data";
import usersRouter from "./users";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(camerasRouter);
router.use(itDataRouter);
router.use(opsDataRouter);
router.use(cairoDataRouter);
router.use(hotelDataRouter);
router.use(usersRouter);

export default router;
