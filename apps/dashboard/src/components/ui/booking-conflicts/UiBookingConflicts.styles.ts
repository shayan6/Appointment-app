import { Alert } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Alert)`
  margin-bottom: ${({ theme }) => theme.marginLG}px;

  p {
    margin: ${({ theme }) => `${theme.marginXXS}px 0 ${theme.marginXS}px`};
  }

  ul {
    margin: 0;
    padding-inline-start: ${({ theme }) => theme.paddingMD}px;
  }
`;
