import { Card } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Card)`
  .link-details {
    flex: 1;
    min-width: 0;
  }

  .link-text {
    font-size: ${({ theme }) => theme.fontSizeLG}px;
  }
`;
