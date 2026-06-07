import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import customersRouter from "./customers";
import productsRouter from "./products";
import ordersRouter from "./orders";
import inventoryRouter from "./inventory";
import dashboardRouter from "./dashboard";
import reportsRouter from "./reports";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(customersRouter);
router.use(productsRouter);
router.use(ordersRouter);
router.use(inventoryRouter);
router.use(dashboardRouter);
router.use(reportsRouter);

export default router;
