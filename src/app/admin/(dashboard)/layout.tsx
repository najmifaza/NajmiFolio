import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Column, Row } from "@once-ui-system/core";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminSidebar from "../components/AdminSidebar";
import { AdminToastProvider } from "../components/AdminToast";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const authToken = cookieStore.get("authToken")?.value;
  const isValid = await verifyAuthToken(authToken);

  if (!isValid) {
    redirect("/admin/login");
  }

  const [
    projectsCount,
    experiencesCount,
    studiesCount,
    skillsCount,
    certificatesCount,
    roomsCount,
  ] = await Promise.all([
    prisma.project.count(),
    prisma.experience.count(),
    prisma.study.count(),
    prisma.skillGroup.count(),
    prisma.certificate.count(),
    prisma.messageRoom.count(),
  ]);

  const counts = {
    projects: projectsCount,
    experiences: experiencesCount,
    studies: studiesCount,
    skills: skillsCount,
    certificates: certificatesCount,
    rooms: roomsCount,
  };

  return (
    <AdminToastProvider>
      <Row fill gap="8" padding="8" m={{ direction: "column" }} style={{ minHeight: "100vh" }}>
        <AdminSidebar counts={counts} />
        <Column
          fill
          flex={1}
          background="page"
          radius="l"
          border="surface"
          overflowY="auto"
          horizontal="center"
        >
          <Column as="main" fillWidth maxWidth={75} padding="24" gap="24">
            {children}
          </Column>
        </Column>
      </Row>
    </AdminToastProvider>
  );
}
