import "./style.css";
import "./workspace.css";
import "./sections.css";
export const metadata = {
  title: "روال | برنامه روزانه",
  description: "مدیریت کارهای روزانه، یادآورها و گزارش هفتگی",
};
export default function Layout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      {/* Browser extensions can add attributes to body before hydration. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
