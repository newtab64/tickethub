import { parseLegalTab } from "../data/faq-content";
import { FaqExplorer } from "./faq-explorer";

// Trang render tren may chu; phan tuong tac tim kiem va loc chay o FaqExplorer.
export function FaqAndLegalPage({ tab }: { tab?: string | undefined }) {
  const active = parseLegalTab(tab);
  return (
    <div className="min-h-screen pb-16">
      <FaqExplorer activeTab={active} />
    </div>
  );
}
