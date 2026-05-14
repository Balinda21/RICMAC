import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import './globals.css';
import 'leaflet/dist/leaflet.css';
import { Providers } from './providers';

const outfit = Outfit({
  variable: '--font-outfit',
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
});

export const metadata: Metadata = {
  title: 'RICMAC Consult',
  description: 'Fuel Transport Management System',
  icons: {
    icon: [
      { url: '/ricmac-logo.png', type: 'image/png' },
    ],
    shortcut: '/ricmac-logo.png',
    apple: '/ricmac-logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} h-full`}>
      <body className="h-full antialiased bg-gray-50 dark:bg-gray-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
