import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FormProps } from "antd";
import { Alert, App, Button, Card, Flex, Form, Input } from "antd";
import { useAuth } from "../../context/AuthContext";
import "./auth.css";

export function ForgotPasswordPage() {
  type FieldType = {
    email?: string;
  };

  const { forgotPassword } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const onFinish: FormProps<FieldType>["onFinish"] = async (values) => {
    if (!values.email) return;
    setSubmitting(true);
    try {
      const result = await forgotPassword(values.email);
      setInfoMessage(result.message);
      setResetToken(result.resetToken ?? null);
      notification.success({
        title: "Reset Request Sent",
        description: result.message,
        placement: "top",
        duration: 5,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not request password reset";
      notification.error({
        title: "Request Failed",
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
        title="Forgot Password"
        style={{ width: "100%", maxWidth: 500, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
      >
        {infoMessage && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={infoMessage}
            description={
              resetToken ? (
                <div style={{ marginTop: 8 }}>
                  <div>Dev reset link ready:</div>
                  <Button
                    type="link"
                    style={{ padding: 0 }}
                    onClick={() => navigate(`/reset-password?token=${encodeURIComponent(resetToken)}`)}
                  >
                    Continue to Reset Password
                  </Button>
                </div>
              ) : undefined
            }
          />
        )}

        <Form
          name="forgot-password"
          layout="vertical"
          onFinish={onFinish}
          autoComplete="off"
        >
          <Form.Item<FieldType>
            label="Email"
            name="email"
            rules={[
              { required: true, message: "Email is required" },
              { type: "email", message: "Please enter a valid email address" },
            ]}
          >
            <Input placeholder="you@example.com" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 8 }}>
            <Button
              className="authButton"
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
            >
              Send Reset Link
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
