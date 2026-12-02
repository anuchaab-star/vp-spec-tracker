import { getSessionUser } from "@/lib/auth";
import ProjectForm from "@/components/ProjectForm";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string }>;
}) {
  const user = await getSessionUser();
  const sp = await searchParams;
  const defaultSpecifier =
    user?.role === "SPECIFIER" ? user.displayName : "";

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          แจ้งลงทะเบียนโครงการวางสเปคใหม่
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          ระบบจะช่วยตรวจสอบโครงการซ้ำและเครดิตผู้วางสเปคให้อัตโนมัติขณะกรอกข้อมูล
        </p>
      </div>

      <ProjectForm
        mode="create"
        initialData={sp.name ? { projectName: sp.name } : undefined}
        defaultSpecifierName={defaultSpecifier}
      />
    </div>
  );
}
