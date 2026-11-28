import { Form } from 'antd';
import styled from 'styled-components';
import type { LoginRequest } from '@appt/shared';

export const Wrapper = styled(Form<LoginRequest>)`
  .login-error {
    margin-bottom: ${({ theme }) => theme.marginLG}px;
  }
`;
