import type { ReactNode } from 'react';
import { Typography } from 'antd';
import { Wrapper } from './PageHeader.styles';

export interface PageHeaderProps {
  title: string;
  description?: string;
  /** e.g. an "Add" button, on the right */
  extra?: ReactNode;
}

export function PageHeader({ title, description, extra }: PageHeaderProps) {
  return (
    <Wrapper justify="space-between" align="flex-start" gap={16} wrap>
      <div>
        <Typography.Title level={2} className="page-title">
          {title}
        </Typography.Title>
        {description && (
          <Typography.Text type="secondary" className="page-description">
            {description}
          </Typography.Text>
        )}
      </div>
      {extra}
    </Wrapper>
  );
}
