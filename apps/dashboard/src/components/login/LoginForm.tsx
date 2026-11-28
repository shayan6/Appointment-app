import { Alert, Button, Form, Input } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import type { LoginRequest } from '@appt/shared';
import { Wrapper } from './LoginForm.styles';

export interface LoginFormProps {
  /** Shown above the fields when the last attempt failed */
  error: string | null;
  isSubmitting: boolean;
  onSubmit: (credentials: LoginRequest) => void;
}

/** Email and password. Checks they're filled in; the API checks they're right. */
export function LoginForm({ error, isSubmitting, onSubmit }: LoginFormProps) {
  return (
    <Wrapper
      layout="vertical"
      requiredMark={false}
      onFinish={onSubmit}
      disabled={isSubmitting}
      size="large"
    >
      {error && <Alert className="login-error" type="error" title={error} showIcon />}
      <Form.Item
        label="Email"
        name="email"
        rules={[
          { required: true, message: 'Please enter your email.' },
          { type: 'email', message: 'Please enter a valid email.' },
        ]}
      >
        <Input prefix={<MailOutlined />} autoComplete="username" autoFocus />
      </Form.Item>
      <Form.Item
        label="Password"
        name="password"
        rules={[{ required: true, message: 'Please enter your password.' }]}
      >
        <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
      </Form.Item>
      <Button type="primary" htmlType="submit" block loading={isSubmitting}>
        Log in
      </Button>
    </Wrapper>
  );
}
