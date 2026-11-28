import { Card } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';

export const Wrapper = styled(Card)`
  /* The table fills the card edge to edge; antd has no prop for the body padding. */
  .ant-card-body {
    padding: 0;
  }

  .appointment-row {
    cursor: pointer;
  }

  .appointment-row.is-cancelled td {
    color: ${color.gray500};
  }

  .customer-name {
    height: auto;
    padding: 0;
    font-weight: 500;
  }

  .secondary-line {
    color: ${color.gray500};
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
