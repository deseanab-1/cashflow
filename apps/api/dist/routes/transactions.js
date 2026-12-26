import { Router } from "express";
import { authenticate } from "../middleware/auth";
import { create, deleteTransaction, list, update } from "../controllers/transaction";
export const transactionsRouter = Router();
transactionsRouter.get("/", authenticate, list);
transactionsRouter.post("/", authenticate, create);
transactionsRouter.put("/:id", authenticate, update);
transactionsRouter.delete("/:id", authenticate, deleteTransaction);
