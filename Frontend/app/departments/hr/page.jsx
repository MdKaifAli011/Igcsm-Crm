import { DepartmentPage } from "@/components/department-page";

const department = {
  title: "Human Resources",
  description: "Organize people operations and give each HR specialty a clear place to report progress.",
  lead: "HR Department Lead",
  agents: [
    { name: "Recruitment", description: "Supports role planning, candidate coordination, and hiring progress." },
    { name: "Onboarding", description: "Guides new team members through their onboarding steps." },
    { name: "Employee Support", description: "Helps organize internal requests and people operations." },
  ],
};

export default function HumanResourcesPage() {
  return <DepartmentPage department={department} />;
}
