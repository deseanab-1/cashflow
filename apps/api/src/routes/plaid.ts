import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { createLinkToken, exchangePublicToken } from "../controllers/plaid.js";

export const plaidRouter = Router();

plaidRouter.post("/create-link-token", authenticate, createLinkToken);
plaidRouter.post("/exchange-public-token", authenticate, exchangePublicToken);
