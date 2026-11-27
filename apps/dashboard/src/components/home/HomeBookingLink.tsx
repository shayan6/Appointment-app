import { Card, Typography } from 'antd';
import { bookingLink } from '../../utils/booking-link';

export interface HomeBookingLinkProps {
  slug: string;
}

/** The business's booking link, ready to copy into WhatsApp or print as a QR code. */
export function HomeBookingLink({ slug }: HomeBookingLinkProps) {
  const link = bookingLink(slug);

  return (
    <Card title="Your booking link">
      <Typography.Paragraph type="secondary">
        Share this link with customers so they can book online.
      </Typography.Paragraph>
      <Typography.Text copyable={{ text: link }} code style={{ fontSize: 16 }}>
        {link}
      </Typography.Text>
    </Card>
  );
}
