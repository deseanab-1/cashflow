import { Configuration, PlaidApi, PlaidEnvironments } from "plaid/legacy";

export function isPlaidConfigured(): boolean {
  return Boolean(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);
}

function getPlaidBasePath(): string {
  const env = (process.env.PLAID_ENV ?? "sandbox").toLowerCase();
  if (env === "production") return PlaidEnvironments.production;
  return PlaidEnvironments.sandbox;
}

export function createPlaidClient(): PlaidApi {
  const config = new Configuration({
    basePath: getPlaidBasePath(),
    baseOptions: {
      headers: {
        "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID ?? "",
        "PLAID-SECRET": process.env.PLAID_SECRET ?? "",
      },
    },
  });

  return new PlaidApi(config);
}
