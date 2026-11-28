import { Card } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Card)`
  /* The table fills the card edge to edge; antd has no prop for the body padding. */
  .ant-card-body {
    padding: 0;
  }

  .customer-row {
    cursor: pointer;
  }

  .customer-name {
    height: auto;
    padding: 0;
    font-weight: 500;
  }
`;
