import "./globals.css";

export const metadata = {
  title: "TPhat Cloud",
  description: "Kho lưu trữ cá nhân của TPhat",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
