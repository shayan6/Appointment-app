import { Card } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';

export const Wrapper = styled(Card)`
  .choices {
    margin-bottom: ${({ theme }) => theme.marginMD}px;
  }

  .message {
    background: ${color.gray100};
  }

  /* The text exactly as sent, line breaks included */
  .message-text {
    margin: 0;
    white-space: pre-wrap;
  }

  .message-note {
    margin-top: ${({ theme }) => theme.marginXS}px;
    color: ${color.gray500};
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
