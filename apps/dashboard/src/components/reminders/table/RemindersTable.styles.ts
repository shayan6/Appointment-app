import { Card } from 'antd';
import styled from 'styled-components';

/** The card holding the reminders table edge to edge. */
export const Wrapper = styled(Card)`
  /* antd's Card has no prop to remove its body padding */
  .ant-card-body {
    padding: 0;
  }

  .phone {
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
