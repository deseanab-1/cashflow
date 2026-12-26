import { useEffect, useState } from "react";
import { Area } from "@ant-design/charts";
import { Alert, Button } from "antd";
import { useAuth } from "../../context/AuthContext";
import { LinkAccountModal, type AccountRecord } from "../../components/accounts/LinkAccountModal";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export function DashboardPage() {
  const { accessToken } = useAuth();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [linkModalOpen, setLinkModalOpen] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    async function fetchAccounts() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/accounts`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;

        const fetched: AccountRecord[] = Array.isArray(data?.accounts) ? data.accounts : [];
        setAccounts(fetched);

        const hasLinkedAccount = fetched.some((a) => a.type !== "default");
        if (!hasLinkedAccount) {
          setLinkModalOpen(true);
        }
      } catch {
        // Keep dashboard usable if API request fails
      } finally {
        if (active) setLoadingAccounts(false);
      }
    }

    fetchAccounts();
    return () => {
      active = false;
    };
  }, [accessToken]);

  const linkedAccounts = accounts.filter((a) => a.type !== "default");
  const hasLinkedAccount = linkedAccounts.length > 0;

  const handleAccountsLinked = (newAccounts: AccountRecord[]) => {
    setAccounts((prev) => {
      const existingIds = new Set(prev.map((a) => a.id));
      const merged = [...prev];
      for (const acc of newAccounts) {
        const idx = merged.findIndex((a) => a.id === acc.id);
        if (idx >= 0) {
          merged[idx] = acc;
        } else if (!existingIds.has(acc.id)) {
          merged.push(acc);
        }
      }
      return merged;
    });
    setLinkModalOpen(false);
  };

  const axes = [
    { date: "2024-06-01", spend: 18400 },
    { date: "2024-07-01", spend: 21200 },
    { date: "2024-08-01", spend: 19800 },
    { date: "2024-09-01", spend: 23100 },
    { date: "2024-10-01", spend: 25600 },
    { date: "2024-11-01", spend: 31200 },
    { date: "2024-12-01", spend: 38400 },
    { date: "2025-01-01", spend: 22100 },
    { date: "2025-02-01", spend: 20300 },
    { date: "2025-03-01", spend: 24700 },
    { date: "2025-04-01", spend: 27900 },
    { date: "2025-05-01", spend: 29500 },
  ];

  const data = axes.map((d) => ({ ...d, date: new Date(d.date) }));

  const config = {
    data,
    encode: {
      x: "date",
      y: "spend",
    },
    scale: {
      x: { type: "time" },
      y: {
        tickCount: 5,
        labelFormatter: (v: number) => `$${(v / 1000).toFixed(0)}k`,
      },
    },
    style: {
      fill: "#378ADD",
      fillOpacity: 0.15,
      stroke: "#378ADD",
      lineWidth: 2,
    },
    tooltip: {
      items: [
        {
          channel: "y",
          name: "Spend",
          valueFormatter: (v: number) => `$${v.toLocaleString()}`,
        },
      ],
    },
  };

  return (
    <div className="text-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-3 max-w-2xl">Overview of budget</p>
        </div>
        {hasLinkedAccount && (
          <Button type="primary" onClick={() => setLinkModalOpen(true)}>
            Add Account
          </Button>
        )}
      </div>

      {!loadingAccounts && !hasLinkedAccount && (
        <Alert
          type="info"
          showIcon
          className="mt-6"
          title="No bank account linked yet"
          description="Link your first checking, savings, or credit account to start tracking your spending and savings."
          action={
            <Button type="primary" size="small" onClick={() => setLinkModalOpen(true)}>
              Link Account
            </Button>
          }
        />
      )}

      {hasLinkedAccount && (
        <div className="mt-6 flex flex-wrap gap-2">
          {linkedAccounts.map((acc) => (
            <div
              key={acc.id}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm"
            >
              <span className="font-medium">{acc.name}</span>
              {acc.mask && <span className="ml-1 text-slate-400">•••• {acc.mask}</span>}
              <span className="ml-2 text-slate-500">
                {acc.type} · {acc.currency}
              </span>
              {typeof acc.balanceCents === "number" && (
                <span className="ml-2 font-medium text-emerald-700">
                  ${(acc.balanceCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          { title: "Cashflow", desc: "Income vs spending for the month" },
          { title: "Top categories", desc: "Where you spend most" },
          { title: "Remaining", desc: "Budget remaining by category" },
        ].map((c) => (
          <div
            key={c.title}
            className="rounded-xl border border-white/10 bg-white/5 p-4"
          >
            <div className="font-medium">{c.title}</div>
            <div className="mt-1 text-sm text-zinc-950">{c.desc}</div>
          </div>
        ))}
      </div>

      <Area {...config} />

      <LinkAccountModal
        open={linkModalOpen}
        onCancel={() => setLinkModalOpen(false)}
        onAccountsLinked={handleAccountsLinked}
      />
    </div>
  );
}
