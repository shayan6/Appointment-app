import { Flex } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Flex)`
  /* Badge has no size prop for its text; small text on one line keeps table rows compact. */
  .ant-badge-status-text {
    font-size: ${({ theme }) => theme.fontSizeSM}px;
    white-space: nowrap;
  }
`;
