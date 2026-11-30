import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '租房地图导航',
  description: '输入地址查询周边租房，地图展示价格/距离/地铁，步行公交导航',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
