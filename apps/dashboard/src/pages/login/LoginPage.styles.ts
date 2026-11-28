import { Flex } from 'antd';
import styled from 'styled-components';

/** The login screen: the card centred on the page. */
export const Wrapper = styled(Flex)`
  min-height: 100vh;
  padding: ${({ theme }) => theme.padding}px;

  .login-card {
    width: 100%;
    max-width: 400px;
  }

  .login-title {
    margin-top: 0;
  }

  .session-ended {
    margin-bottom: ${({ theme }) => theme.marginLG}px;
  }
`;
