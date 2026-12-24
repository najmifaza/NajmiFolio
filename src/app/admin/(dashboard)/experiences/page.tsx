import { prisma } from "@/lib/prisma";
import ExperiencesManager from "./ExperiencesManager";

export default async function AdminExperiencesPage() {
  const experiences = await prisma.experience.findMany({
    orderBy: { order: "asc" },
    include: { translations: true },
  });

  // Professional entries first, each group ordered by its own `order` column.
  const ordered = experiences.sort((a, b) =>
    a.category === b.category ? a.order - b.order : a.category === "PROFESSIONAL" ? -1 : 1,
  );

  return <ExperiencesManager initialExperiences={JSON.parse(JSON.stringify(ordered))} />;
}
