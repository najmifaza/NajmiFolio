import { prisma } from "@/lib/prisma";
import type { Locale } from "@/resources/i18n";
import { getDynamicDictionary, pickTranslation } from "@/services/contentService";
import type { Prisma } from "@prisma/client";
import { unstable_cache, updateTag } from "next/cache";
import { cache } from "react";

export interface ProjectData {
  slug: string;
  content: string;
  metadata: {
    title: string;
    subtitle?: string;
    publishedAt: string;
    summary: string;
    image?: string;
    images: string[];
    tag?: string;
    team: Array<{
      name: string;
      role: string;
      avatar: string;
      linkedIn: string;
    }>;
    link?: string;
    github?: string;
  };
}

// Team comes from the profile row, not a hardcoded literal — one source of truth
// for name/role/avatar/LinkedIn. ponytail: single-owner portfolio, so the team is
// always the profile owner. Add a Team model when projects need real co-authors.
async function getTeam(locale: Locale): Promise<ProjectData["metadata"]["team"]> {
  const { person, social } = await getDynamicDictionary(locale);
  const linkedIn = social.find((s) => s.name.toLowerCase().includes("linkedin"))?.link ?? "";

  return [
    {
      name: person.name,
      role: person.role,
      avatar: person.avatar,
      linkedIn,
    },
  ];
}

export const PROJECT_CACHE_TAG = "projects";
const CACHE_TTL_SECONDS = 300;

// Shared across all server instances (Next data cache) and invalidated from CMS
// server actions via updateTag, so edits show up everywhere immediately.
export function invalidateProjectCache() {
  updateTag(PROJECT_CACHE_TAG);
}

type ProjectWithTranslations = Prisma.ProjectGetPayload<{ include: { translations: true } }>;

function mapProject(
  p: ProjectWithTranslations,
  locale: Locale,
  team: ProjectData["metadata"]["team"],
): ProjectData {
  const trans = pickTranslation(p.translations, locale);
  const images = (p.images as string[]) || [];

  return {
    slug: p.slug,
    content: trans?.content || "",
    metadata: {
      title: trans?.title || p.slug,
      publishedAt: p.publishedAt ? p.publishedAt.toISOString().split("T")[0] : "",
      summary: trans?.summary || "",
      image: images[0] || "",
      images,
      link: p.link || "",
      github: p.github || "",
      team,
    },
  };
}

async function loadProjects(locale: Locale): Promise<ProjectData[]> {
  try {
    const [projects, team] = await Promise.all([
      prisma.project.findMany({
        orderBy: [{ order: "asc" }, { publishedAt: "desc" }],
        include: { translations: { where: { locale: { in: [locale, "id"] } } } },
      }),
      getTeam(locale),
    ]);

    return projects.map((p) => mapProject(p, locale, team));
  } catch (error) {
    console.error("[projects] DB read failed:", error instanceof Error ? error.message : error);
    return [];
  }
}

async function loadProjectBySlug(slug: string, locale: Locale): Promise<ProjectData | null> {
  try {
    const [p, team] = await Promise.all([
      prisma.project.findUnique({
        where: { slug },
        include: { translations: { where: { locale: { in: [locale, "id"] } } } },
      }),
      getTeam(locale),
    ]);

    return p ? mapProject(p, locale, team) : null;
  } catch (error) {
    console.error("[projects] slug read failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

const cachedProjects = unstable_cache(loadProjects, ["projects-list"], {
  revalidate: CACHE_TTL_SECONDS,
  tags: [PROJECT_CACHE_TAG],
});

const cachedProjectBySlug = unstable_cache(loadProjectBySlug, ["project-by-slug"], {
  revalidate: CACHE_TTL_SECONDS,
  tags: [PROJECT_CACHE_TAG],
});

export const getProjectsFromDB = cache(
  (locale: Locale = "id"): Promise<ProjectData[]> => cachedProjects(locale),
);

export const getProjectBySlugFromDB = cache(
  (slug: string, locale: Locale = "id"): Promise<ProjectData | null> =>
    cachedProjectBySlug(slug, locale),
);
