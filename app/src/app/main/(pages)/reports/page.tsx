import { ReportsView } from "@/src/components/reports/reportsView";
import { getReportsData } from "@/src/lib/actions/reports";

type Props = {
  searchParams: Promise<{ months?: string }>;
};

// Página de relatórios: lê ?months=N (default 6) e busca os dados no server.
export default async function ReportsPage({ searchParams }: Props) {
  const { months } = await searchParams;
  const data = await getReportsData(Number(months));

  return <ReportsView data={data} />;
}
