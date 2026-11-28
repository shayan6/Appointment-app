import { Button, Result } from 'antd';

export interface UiLoadErrorProps {
  onRetry: () => void;
}

/** Shown in place of a page's content when its data couldn't be loaded. */
export function UiLoadError({ onRetry }: UiLoadErrorProps) {
  return (
    <Result
      status="error"
      title="Couldn't load this page"
      subTitle="Check your connection and try again."
      extra={
        <Button type="primary" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}
