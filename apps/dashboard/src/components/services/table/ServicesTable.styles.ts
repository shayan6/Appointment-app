import { Card } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';

/** The card holding the services table edge to edge. */
export const Wrapper = styled(Card)`
  /* antd's Card has no prop to remove its body padding */
  .ant-card-body {
    padding: 0;
  }

  .service-name {
    font-weight: 500;
  }

  .service-description {
    color: ${color.gray500};
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
