import { Flex } from 'antd';
import styled from 'styled-components';

export const Wrapper = styled(Flex)`
  margin-bottom: ${({ theme }) => theme.marginLG}px;

  .page-title {
    margin: 0;
  }

  .page-description {
    display: block;
    margin-top: ${({ theme }) => theme.marginXXS}px;
  }
`;
