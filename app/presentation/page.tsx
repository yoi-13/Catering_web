import App from "@/components/App";
export const metadata = {
  title: "Gather Catering",
  robots: { index: false, follow: false },
};
export default function Presentation() {
  return <App connected={false} presentation />;
}
