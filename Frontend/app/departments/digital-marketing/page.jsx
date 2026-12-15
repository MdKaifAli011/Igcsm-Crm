import { DepartmentPage } from "@/components/department-page";

const department = {
  title: "Digital Marketing",
  description: "Coordinate campaigns and specialist agents from one clear department workspace.",
  lead: "Digital Marketing Lead",
  agents: [
    { name: "Content", description: "Plans and prepares content for campaigns and channels." },
    { name: "Social Media", description: "Supports publishing plans and social channel activity." },
    { name: "SEO & Analytics", description: "Tracks search visibility and campaign performance." },
  ],
};

export default function DigitalMarketingPage() {
  return <DepartmentPage department={department} />;
}
