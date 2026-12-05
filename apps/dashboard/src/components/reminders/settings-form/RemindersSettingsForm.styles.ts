import { Form } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';
import type { RemindersSettingsFormValues } from './RemindersSettingsForm';

export const Wrapper = styled(Form<RemindersSettingsFormValues>)`
  .channel {
    margin-bottom: ${({ theme }) => theme.marginSM}px;
  }

  .channel-label {
    margin-left: ${({ theme }) => theme.marginXS}px;
  }

  .channel-note {
    margin-left: 52px;
    color: ${color.gray500};
    font-size: ${({ theme }) => theme.fontSizeSM}px;
  }
`;
