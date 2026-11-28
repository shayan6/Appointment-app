import { useState } from 'react';
import { Input, Result, Typography } from 'antd';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { CustomersDetailsDrawer } from '../../components/customers/details-drawer/CustomersDetailsDrawer';
import { CustomersTable } from '../../components/customers/table/CustomersTable';
import { UiLoadError } from '../../components/ui/load-error/UiLoadError';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { useApiData } from '../../hooks/useApiData';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import * as customersService from '../../services/customers.service';
import { Wrapper } from './CustomersPage.styles';

/** Everyone who has booked, searchable by name or phone. ?customer=<id> opens one. */
export function CustomersPage() {
  function openCustomer(customerId: string | null) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (customerId) params.set('customer', customerId);
      else params.delete('customer');
      return params;
    });
  }

  const { state: auth } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const customerId = searchParams.get('customer');
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText);
  const list = useApiData((signal) => customersService.searchCustomers(search, signal), [search]);
  const detail = useApiData(
    (signal) =>
      customerId ? customersService.getCustomer(customerId, signal) : Promise.resolve(null),
    [customerId],
  );

  const business = auth.status === 'logged-in' ? auth.me.business : null;
  if (!business)
    return <Result status="info" title="This account has no business, so no customers." />;

  return (
    <Wrapper>
      <UiPageHeader
        title="Customers"
        description="Everyone who has booked, most recent first. Find someone by name or phone number."
      />
      <Input.Search
        className="search"
        placeholder="Name or phone, e.g. Ayesha or 0300 123"
        allowClear
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        onSearch={setSearchText}
        aria-label="Search customers"
      />
      {list.state.status === 'error' ? (
        <UiLoadError onRetry={list.reload} />
      ) : (
        <CustomersTable
          customers={list.state.status === 'ready' ? list.state.data.customers : []}
          timeZone={business.timezone}
          isLoading={list.state.status === 'loading'}
          emptyText={search ? 'No customer matches that.' : 'No customers yet.'}
          onOpen={(customer) => openCustomer(customer.id)}
        />
      )}
      {list.state.status === 'ready' && list.state.data.hasMore && (
        <Typography.Paragraph type="secondary" className="more-hint">
          Showing the first 50. Search to find someone else.
        </Typography.Paragraph>
      )}
      <CustomersDetailsDrawer
        isOpen={Boolean(customerId)}
        state={detail.state}
        onRetry={detail.reload}
        onClose={() => openCustomer(null)}
      />
    </Wrapper>
  );
}
