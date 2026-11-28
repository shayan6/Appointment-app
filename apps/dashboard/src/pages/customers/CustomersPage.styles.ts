import styled from 'styled-components';

export const Wrapper = styled.div`
  max-width: 1100px;

  .search {
    max-width: 400px;
    margin-bottom: ${({ theme }) => theme.margin}px;
  }

  .more-hint {
    margin-top: ${({ theme }) => theme.margin}px;
  }
`;
