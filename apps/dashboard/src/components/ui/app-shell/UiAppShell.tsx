import { useState } from 'react';
import { Avatar, Button, Dropdown, Flex, Layout, Menu, Typography, type MenuProps } from 'antd';
import {
  AppstoreOutlined,
  BellOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  HomeOutlined,
  LogoutOutlined,
  ShopOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { MeResponse } from '@appt/shared';
import { Wrapper } from './UiAppShell.styles';

/** The side menu. Each phase adds its pages here. */
const MENU_ITEMS: MenuProps['items'] = [
  { key: '/', icon: <HomeOutlined />, label: 'Home' },
  { key: '/appointments', icon: <CalendarOutlined />, label: 'Appointments' },
  { key: '/customers', icon: <TeamOutlined />, label: 'Customers' },
  { key: '/services', icon: <AppstoreOutlined />, label: 'Services' },
  { key: '/opening-hours', icon: <ClockCircleOutlined />, label: 'Opening hours' },
  { key: '/days-off', icon: <CloseCircleOutlined />, label: 'Days off' },
  { key: '/reminders', icon: <BellOutlined />, label: 'Reminders' },
  { key: '/business', icon: <ShopOutlined />, label: 'Business' },
];

export interface UiAppShellProps {
  me: MeResponse;
  onLogOut: () => void;
}

/** The frame around every logged-in page: side menu, header with the business, and content. */
export function UiAppShell({ me, onLogOut }: UiAppShellProps) {
  const userMenu: MenuProps = {
    items: [{ key: 'logout', icon: <LogoutOutlined />, label: 'Log out' }],
    onClick: ({ key }) => {
      if (key === 'logout') onLogOut();
    },
  };

  const location = useLocation();
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <Wrapper>
      <Layout.Sider
        className="app-sider"
        breakpoint="lg"
        collapsedWidth={0}
        collapsed={isCollapsed}
        onCollapse={setIsCollapsed}
      >
        <Typography.Title level={5} className="app-brand">
          Appointments
        </Typography.Title>
        <Menu
          mode="inline"
          items={MENU_ITEMS}
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header className="app-header">
          <Flex className="app-header-bar" align="center" justify="space-between" gap={16}>
            <Typography.Text strong ellipsis>
              {me.business?.name ?? 'Platform admin'}
            </Typography.Text>
            <Dropdown menu={userMenu} trigger={['click']}>
              <Button type="text" aria-label={`Account: ${me.user.name}`}>
                <Avatar size="small" icon={<UserOutlined />} />
                {me.user.name}
              </Button>
            </Dropdown>
          </Flex>
        </Layout.Header>
        <Layout.Content className="app-content">
          <Outlet />
        </Layout.Content>
      </Layout>
    </Wrapper>
  );
}
