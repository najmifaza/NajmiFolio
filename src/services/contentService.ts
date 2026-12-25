import { prisma } from "@/lib/prisma";
import type { Dictionary, Locale } from "@/resources/i18n";
import * as enDict from "@/resources/i18n/en";
import * as idDict from "@/resources/i18n/id";
import type { IconName } from "@/resources/icons";
import type { IANATimeZone } from "@/types";
import { unstable_cache, updateTag } from "next/cache";
import { cache } from "react";

const idPlain = { ...idDict };
const enPlain = { ...enDict };

export const CONTENT_CACHE_TAG = "content";
const CACHE_TTL_SECONDS = 60;

// Shared across all server instances (Next data cache) and invalidated from CMS
// server actions via updateTag, so edits show up everywhere immediately.
export function invalidateContentCache() {
  updateTag(CONTENT_CACHE_TAG);
}

type WithLocale = { locale: string };

// Locale match with Indonesian as fallback, then whatever exists.
export function pickTranslation<T extends WithLocale>(
  translations: T[],
  locale: Locale,
): T | undefined {
  return (
    translations.find((t) => t.locale === locale) ??
    translations.find((t) => t.locale === "id") ??
    translations[0]
  );
}

async function loadDictionary(locale: Locale): Promise<Dictionary> {
  const baseDict = locale === "en" ? enPlain : idPlain;

  try {
    const profile = await prisma.profile.findUnique({
      where: { id: "default" },
      include: {
        translations: true,
        socialLinks: { orderBy: { order: "asc" } },
        experiences: {
          include: { translations: true },
          orderBy: { order: "asc" },
        },
        studies: {
          include: { translations: true },
          orderBy: { order: "asc" },
        },
        skills: {
          include: { translations: true },
          orderBy: { order: "asc" },
        },
        certificates: { orderBy: { order: "asc" } },
      },
    });

    if (!profile) return baseDict;

    const pTrans = pickTranslation(profile.translations, locale);

    const fullName = pTrans?.name ?? "";
    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] ?? "";
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : fullName;

    const person = {
      ...baseDict.person,
      name: fullName,
      firstName,
      lastName,
      role: pTrans?.role ?? "",
      avatar: profile.avatar || "",
      email: profile.email || "",
      location: (profile.location as IANATimeZone) || baseDict.person.location,
      languages: (profile.languages as string[]) || [],
    };

    const social = profile.socialLinks.map((s) => ({
      name: s.name,
      icon: s.icon as IconName,
      link: s.link,
      essential: s.essential,
    }));

    const home = {
      ...baseDict.home,
      title: pTrans?.name ? `${pTrans.name} | Portfolio` : baseDict.home.title,
      headline: pTrans?.headline ?? baseDict.home.headline,
      subline: pTrans?.subline ?? baseDict.home.subline,
    };

    const mapExp = (e: (typeof profile.experiences)[0]) => {
      const eTrans = pickTranslation(e.translations, locale);
      return {
        company: e.company,
        timeframe: e.timeframe,
        role: eTrans?.role ?? "",
        achievements: (eTrans?.achievements as string[]) || [],
        images: e.images
          ? (
              e.images as Array<{
                src: string;
                alt?: string;
                width?: number;
                height?: number;
              }>
            ).map((img) => ({
              src: typeof img === "string" ? img : img.src,
              alt: (typeof img === "object" && img.alt) || e.company,
              width: (typeof img === "object" && img.width) || 600,
              height: (typeof img === "object" && img.height) || 400,
            }))
          : undefined,
      };
    };

    const mapByCategory = (category: "PROFESSIONAL" | "ORGANIZATION") =>
      profile.experiences.filter((e) => e.category === category).map(mapExp);

    const about = {
      ...baseDict.about,
      title: pTrans?.aboutTitle ?? baseDict.about.title,
      description: pTrans?.aboutDesc ?? baseDict.about.description,
      intro: {
        ...baseDict.about.intro,
        description: pTrans?.intro ?? baseDict.about.intro.description,
      },
      work: {
        ...baseDict.about.work,
        experiences: mapByCategory("PROFESSIONAL"),
      },
      organization: {
        ...baseDict.about.organization,
        experiences: mapByCategory("ORGANIZATION"),
      },
      studies: {
        ...baseDict.about.studies,
        institutions: profile.studies.map((st) => {
          const stTrans = pickTranslation(st.translations, locale);
          return {
            name: st.institution,
            description: stTrans?.degree || stTrans?.description || "",
          };
        }),
      },
      technical: {
        ...baseDict.about.technical,
        skills: profile.skills.map((sg) => {
          const sgTrans = pickTranslation(sg.translations, locale);
          return {
            title: sgTrans?.title || sg.title,
            description: sgTrans?.description || "",
            tags: Array.isArray(sg.skills)
              ? (sg.skills as Array<string | { name: string; icon?: string }>).map((t) => {
                  const name = typeof t === "string" ? t : t.name;
                  const icon = typeof t === "object" && t.icon ? t.icon : name;
                  return { name, icon };
                })
              : [],
          };
        }),
      },
    };

    // Meta fields derive from the DB name (the i18n placeholders are empty by design).
    const project = {
      ...baseDict.project,
      title: `Project – ${fullName}`,
      description: `Design and dev projects by ${fullName}`,
    };

    const newsletter = {
      ...baseDict.newsletter,
      title: `Follow to ${lastName || fullName}'s Social Media`,
    };

    const licenses = {
      ...baseDict.licenses,
      title: `Licenses & certifications – ${fullName}`,
      description: `Professional certifications and achievements by ${fullName}`,
      certificates: profile.certificates.map((c) => ({
        title: c.title,
        issuer: c.issuer,
        date: c.date,
        image: c.image,
        url: c.url || undefined,
      })),
    };

    return {
      ...baseDict,
      person,
      social,
      home,
      about,
      project,
      newsletter,
      licenses,
    };
  } catch (err) {
    // DB busy/exhausted: fall back to the empty-content base dictionary.
    console.error("[content] DB read failed:", err instanceof Error ? err.message : err);
    return baseDict;
  }
}

const cachedDictionary = unstable_cache(loadDictionary, ["content-dictionary"], {
  revalidate: CACHE_TTL_SECONDS,
  tags: [CONTENT_CACHE_TAG],
});

export const getDynamicDictionary = cache(
  (locale: Locale = "id"): Promise<Dictionary> => cachedDictionary(locale),
);
