import "./globals.css";
export const metadata = {
  title: "Gather • Catering",
  description: "Malaysian catering for weddings, corporate lunches and family gatherings.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
