import { ReviewQueue } from "@/components/ops/ReviewQueue";
import { EmployeeOnly } from "@/components/shell/EmployeeOnly";
export default function TransfersPage() {
  return <EmployeeOnly><ReviewQueue /></EmployeeOnly>;
}
