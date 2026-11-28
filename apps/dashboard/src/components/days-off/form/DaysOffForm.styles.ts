import { Card } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Card)`
  margin-bottom: ${({ theme }) => theme.marginLG}px;

  /* The inline form wraps on narrow screens; keep the rows apart */
  .ant-form-inline {
    row-gap: ${({ theme }) => theme.marginSM}px;
  }

  .reason-input {
    width: 240px;
  }
`;
