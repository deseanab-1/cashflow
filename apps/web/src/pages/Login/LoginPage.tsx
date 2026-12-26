import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FormProps } from "antd";
import { App, Button, Card, Checkbox, Flex, Form, Input } from "antd";
import { useAuth } from "../../context/AuthContext";
import "./auth.css";

export function LoginPage() {
  type FieldType = {
    username?: string;
    password?: string;
    remember?: boolean;
  };

  const { login, isAuthenticated } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { notification } = App.useApp();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const onFinish: FormProps<FieldType>["onFinish"] = async (values) => {
    if (!values.username || !values.password) return;
    setSubmitting(true);
    try {
      await login(values.username, values.password);
      notification.success({
        message: "Login Successful",
        description: "Welcome back!",
        placement: "top",
        duration: 3,
      });
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed";
      notification.error({
        message: "Login Failed",
        description: message,
        placement: "top",
        duration: 5,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const onFinishFailed: FormProps<FieldType>["onFinishFailed"] = (errorInfo) => {
    const firstError = errorInfo.errorFields?.[0]?.errors?.[0] ?? "Please check your inputs.";
    notification.error({
      message: "Validation Error",
      description: firstError,
      placement: "top",
      duration: 5,
    });
  };

  return (
    <Flex justify="center" align="center" style={{ minHeight: "50vh", background: "#f5f5f5" }}>
      <Card
        title="Sign In"
        style={{ width: "100%", maxWidth: 500, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
      >
        <Form
          className="loginForm"
          name="login"
          layout="vertical"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          onFinishFailed={onFinishFailed}
          autoComplete="off"
        >
          <Form.Item<FieldType>
            label="Email"
            name="username"
            rules={[
              { required: true, message: "Email is required" },
              { type: "email", message: "Please enter a valid email address" },
            ]}
          >
            <Input />
          </Form.Item>

          <Form.Item<FieldType>
            label="Password"
            name="password"
            rules={[{ required: true, message: "Please input your password!" }]}
          >
            <Input.Password />
          </Form.Item>

          <Form.Item<FieldType> name="remember" valuePropName="checked" style={{ marginBottom: 12 }}>
            <Flex justify="space-between" align="center">
              <Checkbox>Remember me</Checkbox>
              <Button
                type="link"
                htmlType="button"
                onClick={() => navigate("/forgot-password")}
                style={{ padding: 0 }}
              >
                Forgot password?
              </Button>
            </Flex>
          </Form.Item>

          <Form.Item style={{ marginBottom: 8 }}>
            <Button
              className="authButton"
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
            >
              Login
            </Button>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="default"
              htmlType="button"
              onClick={() => navigate("/register")}
              block
            >
              Register
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </Flex>
  );
}
