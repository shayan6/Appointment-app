import styled from 'styled-components';

export const Wrapper = styled.div`
  max-width: 1100px;

  /* The settings form and its preview side by side, stacked on narrow screens */
  .settings {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: ${({ theme }) => theme.marginLG}px;
    align-items: start;
    margin-bottom: ${({ theme }) => theme.marginXL}px;
  }

  .day-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: ${({ theme }) => theme.marginMD}px;
    margin-bottom: ${({ theme }) => theme.marginMD}px;
  }

  .day-title {
    margin: 0;
  }
`;
