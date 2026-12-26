import { useCallback, useEffect, useState } from "react";
import { usePlaidLink, type PlaidLinkOnSuccessMetadata } from "react-plaid-link";
import type { FormProps } from "antd";
import { Alert, App, Button, Divider, Form, Input, Modal, Select } from "antd";
import { useAuth } from "../../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export interface AccountRecord {
  id: string;
  userId: string;
  name: string;
  type: string;
  currency: string;
  country: string;
  mask?: string | null;
  balanceCents?: number | null;
  plaidItemId?: string | null;
  plaidAccountId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface LinkAccountModalProps {
  open: boolean;
  onCancel: () => void;
  onAccountsLinked: (accounts: AccountRecord[]) => void;
}

type FieldType = {
  name: string;
  type: string;
  currency: string;
  country: string;
};

const ACCOUNT_TYPES = [
  { label: "Checking", value: "checking" },
  { label: "Savings", value: "savings" },
  { label: "Credit Card", value: "credit" },
  { label: "Cash", value: "cash" },
  { label: "Investment", value: "investment" },
];

const CURRENCIES = [
  { label: "USD ($)", value: "USD" },
  { label: "CAD ($)", value: "CAD" },
  { label: "EUR (€)", value: "EUR" },
  { label: "GBP (£)", value: "GBP" },
  { label: "AUD ($)", value: "AUD" },
];

export function LinkAccountModal({ open, onCancel, onAccountsLinked }: LinkAccountModalProps) {
  const { accessToken } = useAuth();
  const { notification } = App.useApp();
  const [form] = Form.useForm<FieldType>();

  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [plaidLoading, setPlaidLoading] = useState(false);
  const [plaidError, setPlaidError] = useState<string | null>(null);
  const [exchanging, setExchanging] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);

  useEffect(() => {
    if (!open || !accessToken) return;
    let active = true;

    async function fetchLinkToken() {
      setPlaidLoading(true);
      setPlaidError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/api/plaid/create-link-token`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (!res.ok || typeof data?.link_token !== "string") {
          setLinkToken(null);
          setPlaidError(
            data?.message || "Unable to initialize Plaid Link right now.",
          );
          return;
        }

        setLinkToken(data.link_token);
      } catch {
        if (active) {
          setLinkToken(null);
          setPlaidError("Could not reach the API to initialize Plaid Link.");
        }
      } finally {
        if (active) setPlaidLoading(false);
      }
    }

    fetchLinkToken();
    return () => {
      active = false;
    };
  }, [open, accessToken]);

  const handlePlaidSuccess = useCallback(
    async (publicToken: string | null, metadata: PlaidLinkOnSuccessMetadata) => {
      if (!publicToken) return;
      setExchanging(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/plaid/exchange-public-token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            public_token: publicToken,
            institution: metadata.institution
              ? {
                  institution_id: metadata.institution.institution_id,
                  name: metadata.institution.name,
                }
              : undefined,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !Array.isArray(data?.accounts)) {
          throw new Error(data?.message || "Could not link Plaid account");
        }

        notification.success({
          title: "Bank Account Connected",
          description: `Linked ${data.accounts.length} account${data.accounts.length === 1 ? "" : "s"}${
            metadata.institution?.name ? ` from ${metadata.institution.name}` : ""
          }.`,
          placement: "top",
          duration: 4,
        });

        onAccountsLinked(data.accounts);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not link Plaid account";
        notification.error({
          title: "Plaid Connection Failed",
          description: message,
          placement: "top",
          duration: 5,
        });
      } finally {
        setExchanging(false);
      }
    },
    [accessToken, notification, onAccountsLinked],
  );

  const { open: openPlaid, ready: plaidReady } = usePlaidLink({
    token: linkToken,
    onSuccess: handlePlaidSuccess,
  });

  const handleManualFinish: FormProps<FieldType>["onFinish"] = async (values) => {
    setSubmittingManual(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(values),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.account) {
        throw new Error(data?.message || "Could not link account");
      }

      notification.success({
        title: "Account Added",
        description: `${data.account.name} has been added to your dashboard.`,
        placement: "top",
        duration: 4,
      });

      form.resetFields();
      onAccountsLinked([data.account]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not link account";
      notification.error({
        title: "Failed to Add Account",
        description: message,
        placement: "top",
        duration: 5,
      });
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <Modal
      title="Link a Bank Account"
      open={open}
      onCancel={onCancel}
      footer={
        <Button onClick={onCancel}>
          Set up later
        </Button>
      }
      destroyOnHidden
    >
      <p className="mb-4 text-sm text-slate-600">
        Securely connect your bank with Plaid to automatically import your accounts and balances.
      </p>

      {plaidError && (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          title="Plaid setup required"
          description={plaidError}
        />
      )}

      <Button
        type="primary"
        size="large"
        block
        loading={plaidLoading || exchanging}
        disabled={!plaidReady || !linkToken}
        onClick={() => openPlaid()}
      >
        Connect with Plaid
      </Button>

      <Divider plain>
        <Button type="link" size="small" onClick={() => setShowManual((v) => !v)}>
          {showManual ? "Hide manual setup" : "Or add an account manually"}
        </Button>
      </Divider>

      {showManual && (
        <Form
          form={form}
          name="link-account-manual"
          layout="vertical"
          initialValues={{
            type: "checking",
            currency: "USD",
            country: "United States",
          }}
          onFinish={handleManualFinish}
          autoComplete="off"
        >
          <Form.Item<FieldType>
            label="Account Name"
            name="name"
            rules={[{ required: true, message: "Please enter an account name" }]}
          >
            <Input placeholder="e.g. Chase Checking" />
          </Form.Item>

          <Form.Item<FieldType>
            label="Account Type"
            name="type"
            rules={[{ required: true, message: "Please select an account type" }]}
          >
            <Select options={ACCOUNT_TYPES} />
          </Form.Item>

          <Form.Item<FieldType>
            label="Currency"
            name="currency"
            rules={[{ required: true, message: "Please select a currency" }]}
          >
            <Select options={CURRENCIES} />
          </Form.Item>

          <Form.Item<FieldType>
            label="Country"
            name="country"
            rules={[{ required: true, message: "Please enter a country" }]}
          >
            <Input placeholder="United States" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="default" htmlType="submit" loading={submittingManual} block>
              Add Manual Account
            </Button>
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}
