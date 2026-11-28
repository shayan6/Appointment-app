import { useState } from 'react';
import { App, Button, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { OwnerService, ServiceInput } from '@appt/shared';
import { LoadError } from '../components/LoadError';
import { PageHeader } from '../components/PageHeader';
import { ServicesFormDrawer } from '../components/services/ServicesFormDrawer';
import { ServicesTable } from '../components/services/ServicesTable';
import { useApiData } from '../hooks/useApiData';
import * as servicesService from '../services/services.service';
import { apiErrorMessage } from '../utils/api-errors';

/** What customers can book: add, edit, hide and delete services. */
export function ServicesPage() {
  function openNew() {
    setEditing(null);
    setIsDrawerOpen(true);
  }

  function openEdit(service: OwnerService) {
    setEditing(service);
    setIsDrawerOpen(true);
  }

  async function handleSave(input: ServiceInput) {
    setIsSaving(true);
    try {
      if (editing) await servicesService.updateService(editing.id, input);
      else await servicesService.createService(input);
      message.success(editing ? 'Service saved' : 'Service added');
      setIsDrawerOpen(false);
      reload();
    } catch (err) {
      message.error(apiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(service: OwnerService) {
    try {
      const { outcome } = await servicesService.deleteService(service.id);
      message.success(
        outcome === 'archived'
          ? `${service.name} has bookings, so it's hidden from the booking page instead`
          : `${service.name} deleted`,
      );
      reload();
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  }

  const { message } = App.useApp();
  const { state, reload } = useApiData((signal) => servicesService.getServices(signal));
  const [editing, setEditing] = useState<OwnerService | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (state.status === 'error') return <LoadError onRetry={reload} />;

  return (
    <div style={{ maxWidth: 960 }}>
      <PageHeader
        title="Services"
        description="What customers can book, with how long it takes and the price."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openNew}>
            Add service
          </Button>
        }
      />
      <Card styles={{ body: { padding: 0 } }}>
        <ServicesTable
          services={state.status === 'ready' ? state.data : []}
          isLoading={state.status === 'loading'}
          onEdit={openEdit}
          onDelete={(service) => void handleDelete(service)}
        />
      </Card>
      <ServicesFormDrawer
        service={editing}
        isOpen={isDrawerOpen}
        isSaving={isSaving}
        onSave={(input) => void handleSave(input)}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}
