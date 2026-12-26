import { PrismaClient } from "@prisma/client";
import type { RequestHandler } from "express";
import { CountryCode, Products } from "plaid/legacy";
import { createPlaidClient, isPlaidConfigured } from "../lib/plaid.js";

const prisma = new PrismaClient();

export const createLinkToken: RequestHandler = async (req, res) => {
  try {
    if (!isPlaidConfigured()) {
      return res.status(503).json({
        message: "Plaid is not configured. Add PLAID_CLIENT_ID and PLAID_SECRET to apps/api/.env.",
      });
    }

    const email = (req as any)?.user?.email;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: "User auth failed" });
    }

    const plaidClient = createPlaidClient();
    const response = await plaidClient.linkTokenCreate({
      user: { client_user_id: user.id },
      client_name: "Cash Flow",
      products: [Products.Transactions],
      country_codes: [CountryCode.Us],
      language: "en",
    });

    return res.status(200).json({ link_token: response.data.link_token });
  } catch (error) {
    console.error("Plaid createLinkToken error:", error);
    return res.status(500).json({ message: "Failed to create Plaid link token" });
  }
};

export const exchangePublicToken: RequestHandler = async (req, res) => {
  try {
    if (!isPlaidConfigured()) {
      return res.status(503).json({
        message: "Plaid is not configured. Add PLAID_CLIENT_ID and PLAID_SECRET to apps/api/.env.",
      });
    }

    const email = (req as any)?.user?.email;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: "User auth failed" });
    }

    const publicToken = typeof req.body?.public_token === "string" ? req.body.public_token.trim() : "";
    if (!publicToken) {
      return res.status(400).json({ message: "public_token is required" });
    }

    const institutionId =
      typeof req.body?.institution?.institution_id === "string"
        ? req.body.institution.institution_id
        : undefined;
    const institutionName =
      typeof req.body?.institution?.name === "string"
        ? req.body.institution.name
        : undefined;

    const plaidClient = createPlaidClient();
    const exchangeResponse = await plaidClient.itemPublicTokenExchange({
      public_token: publicToken,
    });

    const accessToken = exchangeResponse.data.access_token;
    const itemId = exchangeResponse.data.item_id;

    const plaidItem = await prisma.plaidItem.upsert({
      where: { itemId },
      update: {
        accessToken,
        institutionId,
        institutionName,
      },
      create: {
        userId: user.id,
        itemId,
        accessToken,
        institutionId,
        institutionName,
      },
    });

    const accountsResponse = await plaidClient.accountsGet({
      access_token: accessToken,
    });

    const savedAccounts = [];
    for (const acc of accountsResponse.data.accounts) {
      const balanceCurrent = acc.balances.current;
      const balanceCents =
        typeof balanceCurrent === "number" ? Math.round(balanceCurrent * 100) : null;
      const currency = acc.balances.iso_currency_code ?? "USD";
      const type = acc.subtype ?? acc.type ?? "checking";

      const existing = await prisma.account.findFirst({
        where: { userId: user.id, plaidAccountId: acc.account_id },
      });

      if (existing) {
        const updated = await prisma.account.update({
          where: { id: existing.id },
          data: {
            plaidItemId: plaidItem.id,
            name: acc.name,
            type,
            currency,
            mask: acc.mask ?? null,
            balanceCents,
          },
        });
        savedAccounts.push(updated);
      } else {
        const created = await prisma.account.create({
          data: {
            userId: user.id,
            plaidItemId: plaidItem.id,
            plaidAccountId: acc.account_id,
            name: acc.name,
            type,
            currency,
            country: "United States",
            mask: acc.mask ?? null,
            balanceCents,
          },
        });
        savedAccounts.push(created);
      }
    }

    return res.status(200).json({
      item: {
        id: plaidItem.id,
        itemId: plaidItem.itemId,
        institutionId: plaidItem.institutionId,
        institutionName: plaidItem.institutionName,
      },
      accounts: savedAccounts,
    });
  } catch (error) {
    console.error("Plaid exchangePublicToken error:", error);
    return res.status(500).json({ message: "Failed to link Plaid account" });
  }
};
