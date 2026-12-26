import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { FormProps } from "antd";
import { App, Button, Card, Flex, Form, Input } from "antd";
import { useAuth } from "../../context/AuthContext";
import "./auth.css";

export function ResetPasswordPage() {
  type FieldType = {
    token?: string;
    password?: string;
    confirmPassword?: string;
  };

  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";
  const { resetPassword } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const onFinish: FormProps<FieldType>["onFinish"] = async (values) => {
    const token = values.token?.trim() || initialToken.trim();
    if (!token || !values.password) return;

    setSubmitting(true);
    try {
      const successMessage = await resetPassword(token, values.password);
      notification.success({
        title: "Password Reset",
        description: successMessage,
        placement: "top",
        duration: 5,
      });
      navigate("/login", { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reset password";
      notification.error({
        title: "Reset Failed",
        description: message,
        placement: "top",
        duration: 5,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Flex justify="center" align="center" style={{ minHeight: "50vh", background: "#f5f5f5" }}>
      <Card
        title="Reset Password"
        style={{ width: "100%", maxWidth: 500, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
      >
        <Form
          name="reset-password"
          layout="vertical"
          initialValues={{ token: initialToken }}
          onFinish={onFinish}
          autoComplete="off"
        >
          {!initialToken && (
            <Form.Item<FieldType>
              label="Reset Token"
              name="token"
              rules={[{ required: true, message: "Reset token is required" }]}
            >
              <Input placeholder="Paste your reset token" />
            </Form.Item>
          )}

          <Form.Item<FieldType>
            label="New Password"
            name="password"
            rules={[
              { required: true, message: "Please input your new password!" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password />
          </Form.Item>

          <Form.Item<FieldType>
            label="Confirm New Password"
            name="confirmPassword"
            dependencies={["password"]}
            hasFeedback
            rules={[
              { required: true, message: "Please confirm your new password!" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("The two passwords do not match!"));
                },
              }),
            ]}
          >
            <Input.Password />
          </Form.Item>

          <Form.Item style={{ marginBottom: 8 }}>
            <Button
              className="authButton"
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
            >
              Reset Password
            </Button>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="default"
              htmlType="button"
              onClick={() => navigate("/login")}
              block
            >
              Back to Login
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </Flex>
  );
}
