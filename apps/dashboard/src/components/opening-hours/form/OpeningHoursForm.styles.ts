import { Form } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';
import type { OpeningHoursFormValues } from './OpeningHoursForm';

export const Wrapper = styled(Form<OpeningHoursFormValues>)`
  /* One weekday per row; a line separates it from the day above */
  .day-row {
    padding: ${({ theme }) => theme.paddingSM}px 0;
  }

  .day-row + .day-row {
    border-top: 1px solid ${color.gray200};
  }

  .day-label {
    width: 170px;
    padding-top: ${({ theme }) => theme.paddingXXS}px;
  }

  .time-range {
    margin-bottom: 0;
  }

  .add-times {
    padding-inline: 0;
  }

  /* "Closed", lined up with the time pickers of open days */
  .closed-text {
    line-height: ${({ theme }) => theme.controlHeight}px;
  }

  .save-button {
    margin-top: ${({ theme }) => theme.margin}px;
  }
`;
