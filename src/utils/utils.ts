import type { Locale } from "@/resources/i18n";
import { type ProjectData, getProjectsFromDB } from "@/services/projectService";

export async function getPostsForCurrentLocale(
  _customPath = ["", "", "", ""],
  locale: Locale = "id",
): Promise<ProjectData[]> {
  try {
    const dbProjects = await getProjectsFromDB(locale);
    return dbProjects || [];
  } catch (err) {
    console.error("DB query failed in getPostsForCurrentLocale:", err);
    return [];
  }
}

export async function getPosts(
  _customPath = ["", "", "", ""],
  locale?: string,
): Promise<ProjectData[]> {
  return getPostsForCurrentLocale(_customPath, locale === "en" ? "en" : "id");
}
