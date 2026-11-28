import { Layout } from 'antd';
import styled from 'styled-components';
import { color } from '../../../colors';

/** The whole logged-in frame; styles for its parts are nested by class name. */
export const Wrapper = styled(Layout)`
  min-height: 100vh;

  .app-sider {
    border-inline-end: 1px solid ${color.gray200};
  }

  .app-brand {
    margin: 0;
    padding: ${({ theme }) => `${theme.paddingMD}px ${theme.paddingLG}px`};
  }

  .app-header {
    border-bottom: 1px solid ${color.gray200};
  }

  .app-header-bar {
    height: 100%;
  }

  .app-content {
    padding: ${({ theme }) => theme.paddingLG}px;
  }
`;
