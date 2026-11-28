import { Alert, Button, Drawer, Skeleton } from 'antd';
import type { CustomerDetail } from '@appt/shared';
import type { ApiDataState } from '../../../hooks/useApiData';
import { CustomersDetails } from '../details/CustomersDetails';

export interface CustomersDetailsDrawerProps {
  isOpen: boolean;
  state: ApiDataState<CustomerDetail | null>;
  onRetry: () => void;
  onClose: () => void;
}

/** A customer's contact details, and their upcoming and past appointments. */
export function CustomersDetailsDrawer({
  isOpen,
  state,
  onRetry,
  onClose,
}: CustomersDetailsDrawerProps) {
  const detail = state.status === 'ready' ? state.data : null;

  return (
    <Drawer
      title={detail?.customer.name ?? 'Customer'}
      open={isOpen}
      onClose={onClose}
      size="large"
      destroyOnHidden
    >
      {state.status === 'loading' && <Skeleton active paragraph={{ rows: 6 }} />}
      {state.status === 'error' && (
        <Alert
          type="error"
          title="Couldn't load this customer."
          action={
            <Button size="small" onClick={onRetry}>
              Try again
            </Button>
          }
        />
      )}
      {detail && <CustomersDetails detail={detail} />}
    </Drawer>
  );
}
