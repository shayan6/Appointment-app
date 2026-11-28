import { useState } from 'react';
import { Avatar, Button, Dropdown, Flex, Layout, Menu, Typography, type MenuProps } from 'antd';
import {
  AppstoreOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  HomeOutlined,
  LogoutOutlined,
  ShopOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { MeResponse } from '@appt/shared';

/** The side menu. Each phase adds its pages here (the schedule in D3). */
const MENU_ITEMS: MenuProps['items'] = [
  { key: '/', icon: <HomeOutlined />, label: 'Home' },
  { key: '/services', icon: <AppstoreOutlined />, label: 'Services' },
  { key: '/opening-hours', icon: <ClockCircleOutlined />, label: 'Opening hours' },
  { key: '/days-off', icon: <CloseCircleOutlined />, label: 'Days off' },
  { key: '/business', icon: <ShopOutlined />, label: 'Business' },
];

export interface AppShellProps {
  me: MeResponse;
  onLogOut: () => void;
}

/** The frame around every logged-in page: side menu, header with the business, and content. */
export function AppShell({ me, onLogOut }: AppShellProps) {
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
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider
        breakpoint="lg"
        collapsedWidth={0}
        collapsed={isCollapsed}
        onCollapse={setIsCollapsed}
        style={{ borderInlineEnd: '1px solid #f0f0f0' }}
      >
        <Typography.Title level={5} style={{ margin: 0, padding: '20px 24px' }}>
          Appointments
        </Typography.Title>
        <Menu
          mode="inline"
          items={MENU_ITEMS}
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
          style={{ borderInlineEnd: 0 }}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header style={{ borderBottom: '1px solid #f0f0f0' }}>
          <Flex align="center" justify="space-between" style={{ height: '100%' }} gap={16}>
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
        <Layout.Content style={{ padding: 24 }}>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
