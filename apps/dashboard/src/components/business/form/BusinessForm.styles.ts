import { Form } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';
import type { BusinessFormValues } from './BusinessForm';

export const Wrapper = styled(Form<BusinessFormValues>)`
  max-width: 560px;

  /* The fixed start of the booking link, before the editable part */
  .link-base {
    color: ${color.gray500};
  }

  .link-warning {
    margin-bottom: ${({ theme }) => theme.marginLG}px;
  }
`;
