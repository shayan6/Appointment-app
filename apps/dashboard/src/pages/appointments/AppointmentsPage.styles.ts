import styled from 'styled-components';

export const Wrapper = styled.div`
  max-width: 1100px;

  .toolbar {
    margin-bottom: ${({ theme }) => theme.margin}px;
  }
`;
