import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FormProps } from "antd";
import { Button, Checkbox, Form, Input, Flex, Card, App } from "antd";
import { useAuth } from "../../context/AuthContext";
import "./register.css";
import "./auth.css";

export function RegisterPage() {
  type FieldType = {
    username?: string;
    password?: string;
    confirmPassword?: string;
    remember?: boolean;
  };

  const { register, isAuthenticated } = useAuth();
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
      const successMessage = await register(values.username, values.password);
      notification.success({
        message: "Registration Successful",
        description: successMessage,
        placement: "top",
        duration: 5,
      });
      navigate("/login");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Please try again later.";
      notification.error({
        message: "Registration Failed",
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
        title="Create an Account"
        style={{ width: "100%", maxWidth: 500, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
      >
        <Form
          className="registerForm"
          name="register"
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
            rules={[
              { required: true, message: "Please input your password!" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password />
          </Form.Item>

          <Form.Item<FieldType>
            label="Confirm Password"
            name="confirmPassword"
            dependencies={["password"]}
            hasFeedback
            rules={[
              {
                required: true,
                message: "Please confirm your password!",
              },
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

          <Form.Item<FieldType> name="remember" valuePropName="checked">
            <Checkbox>Remember me</Checkbox>
          </Form.Item>

          <Form.Item style={{ marginBottom: 8 }}>
            <Button
              className="authButton"
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
            >
              Register
            </Button>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="default"
              htmlType="button"
              onClick={() => navigate("/login")}
              block
            >
              Login
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </Flex>
  );
}
