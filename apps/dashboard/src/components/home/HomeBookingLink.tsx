import { Button, Card, Flex, QRCode, Space, Typography } from 'antd';
import { DownloadOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { bookingLink, whatsappShareLink } from '../../utils/booking-link';

export interface HomeBookingLinkProps {
  slug: string;
  businessName: string;
}

const QR_ID = 'booking-link-qr';

/** The business's booking link: copy it, share it on WhatsApp, or print its QR code. */
export function HomeBookingLink({ slug, businessName }: HomeBookingLinkProps) {
  function downloadQrCode() {
    const canvas = document.getElementById(QR_ID)?.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${slug}-booking-qr.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  const link = bookingLink(slug);

  return (
    <Card title="Your booking link">
      <Flex gap={24} wrap align="center">
        <div id={QR_ID}>
          <QRCode value={link} size={160} bgColor="#ffffff" errorLevel="M" />
        </div>
        <Space orientation="vertical" size={12} style={{ minWidth: 0, flex: 1 }}>
          <Typography.Text type="secondary">
            Share this link with customers, or print the QR code for your counter.
          </Typography.Text>
          <Typography.Text copyable={{ text: link }} code style={{ fontSize: 15 }}>
            {link}
          </Typography.Text>
          <Space wrap>
            <Button
              icon={<WhatsAppOutlined />}
              href={whatsappShareLink(businessName, link)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Share on WhatsApp
            </Button>
            <Button icon={<DownloadOutlined />} onClick={downloadQrCode}>
              Download QR code
            </Button>
          </Space>
        </Space>
      </Flex>
    </Card>
  );
}
