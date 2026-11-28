import styled from 'styled-components';
import { color } from '../../../colors';

export const Wrapper = styled.div`
  .actions {
    margin-top: ${({ theme }) => theme.marginLG}px;
  }

  .cancel-form {
    width: 280px;
  }

  .reschedule {
    margin-top: ${({ theme }) => theme.marginLG}px;
  }

  .reschedule-note {
    margin: ${({ theme }) => theme.margin}px 0;
  }

  .history-title {
    margin-top: ${({ theme }) => theme.marginXL}px;
  }

  .history-time {
    color: ${color.gray500};
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
