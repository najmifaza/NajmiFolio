"use server";

import { uploadAsset } from "@/lib/assetsUploader";
import { verifyAuthToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invalidateContentCache } from "@/services/contentService";
import { invalidateProjectCache } from "@/services/projectService";
import { autoTranslate } from "@/services/translatorService";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

// 1. Auth check helper
export async function verifyAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get("authToken")?.value;
  return verifyAuthToken(token);
}

// 2. Translate text helper action
export async function translateAction(
  text: string,
  from = "id",
  to = "en",
): Promise<{ success: boolean; result: string }> {
  if (!(await verifyAuth())) {
    return { success: false, result: text };
  }

  try {
    const res = await autoTranslate(text, from, to);
    return { success: true, result: res };
  } catch (_err) {
    return { success: false, result: text };
  }
}

// 3. Media Upload Action (uploads directly to Supabase Storage)
export async function uploadMediaAction(formData: FormData): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  if (!(await verifyAuth())) {
    return { success: false, error: "Unauthorized" };
  }

  const file = formData.get("file") as File;
  if (!file) {
    return { success: false, error: "No file provided" };
  }

  const res = await uploadAsset(file, file.name);
  return res;
}

// Minimal shape shared by every ordered delegate (project, experience, certificate,
// study, skillGroup). Typed instead of `any` so the write layer is checked.
interface OrderedModel {
  findUnique(args: {
    where: { id: string };
    select: { order: true };
  }): Promise<{ order: number } | null>;
  updateMany(args: {
    where: Record<string, unknown>;
    data: { order: { increment: number } | { decrement: number } };
  }): Promise<{ count: number }>;
}

type OrderedModelName = "project" | "experience" | "certificate" | "study" | "skillGroup";

// Helper: Auto-shift orders to prevent collision when an order index is inserted/updated
async function reorderEntities(
  model: OrderedModel,
  currentId: string | undefined,
  newOrder: number,
  extraWhere: Record<string, unknown> = {},
) {
  if (currentId) {
    const existing = await model.findUnique({
      where: { id: currentId },
      select: { order: true },
    });
    if (existing && existing.order !== undefined) {
      const oldOrder = existing.order;
      if (oldOrder === newOrder) return;
      if (newOrder < oldOrder) {
        await model.updateMany({
          where: {
            ...extraWhere,
            id: { not: currentId },
            order: { gte: newOrder, lt: oldOrder },
          },
          data: { order: { increment: 1 } },
        });
      } else {
        await model.updateMany({
          where: {
            ...extraWhere,
            id: { not: currentId },
            order: { gt: oldOrder, lte: newOrder },
          },
          data: { order: { decrement: 1 } },
        });
      }
      return;
    }
  }

  // New insertion at newOrder: shift all existing items >= newOrder up by 1
  await model.updateMany({
    where: {
      ...extraWhere,
      ...(currentId ? { id: { not: currentId } } : {}),
      order: { gte: newOrder },
    },
    data: { order: { increment: 1 } },
  });
}

async function deleteAndShiftOrders(
  modelName: OrderedModelName,
  id: string,
  extraWhere: Record<string, unknown> = {},
) {
  await prisma.$transaction(async (tx) => {
    const targetModel = tx[modelName] as unknown as OrderedModel & {
      delete(args: { where: { id: string } }): Promise<unknown>;
    };
    const existing = await targetModel.findUnique({
      where: { id },
      select: { order: true },
    });
    await targetModel.delete({ where: { id } });
    if (existing && existing.order !== undefined) {
      await targetModel.updateMany({
        where: {
          ...extraWhere,
          order: { gt: existing.order },
        },
        data: { order: { decrement: 1 } },
      });
    }
  });
}

// 4. Project CRUD
export interface SaveProjectInput {
  id?: string;
  slug: string;
  link?: string;
  github?: string;
  featured?: boolean;
  order?: number;
  publishedAt?: string;
  images: string[];
  idTitle: string;
  idSummary: string;
  idContent: string;
  enTitle?: string;
  enSummary?: string;
  enContent?: string;
  autoTranslateEn?: boolean;
}

export async function saveProjectAction(data: SaveProjectInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  let enTitle = data.enTitle || "";
  let enSummary = data.enSummary || "";
  let enContent = data.enContent || "";

  if (data.autoTranslateEn || !enTitle) {
    enTitle = await autoTranslate(data.idTitle, "id", "en");
    enSummary = await autoTranslate(data.idSummary, "id", "en");
    if (!enContent && data.idContent) {
      enContent = await autoTranslate(data.idContent, "id", "en");
    }
  }

  const targetOrder = data.order ?? 0;
  const pubDate = data.publishedAt ? new Date(data.publishedAt) : undefined;

  const savedProject = await prisma.$transaction(async (tx) => {
    await reorderEntities(tx.project, data.id, targetOrder);

    let p: { id: string; slug: string };
    if (data.id) {
      p = await tx.project.update({
        where: { id: data.id },
        data: {
          slug: data.slug,
          link: data.link || null,
          github: data.github || null,
          featured: data.featured || false,
          order: targetOrder,
          images: data.images,
          ...(pubDate ? { publishedAt: pubDate } : {}),
        },
      });
    } else {
      p = await tx.project.create({
        data: {
          slug: data.slug,
          link: data.link || null,
          github: data.github || null,
          featured: data.featured || false,
          order: targetOrder,
          images: data.images,
          publishedAt: pubDate || new Date(),
        },
      });
    }

    // Save Indonesian translation
    await tx.projectTranslation.upsert({
      where: {
        projectId_locale: { projectId: p.id, locale: "id" },
      },
      update: {
        title: data.idTitle,
        summary: data.idSummary,
        content: data.idContent,
      },
      create: {
        projectId: p.id,
        locale: "id",
        title: data.idTitle,
        summary: data.idSummary,
        content: data.idContent,
      },
    });

    // Save English translation
    await tx.projectTranslation.upsert({
      where: {
        projectId_locale: { projectId: p.id, locale: "en" },
      },
      update: {
        title: enTitle || data.idTitle,
        summary: enSummary || data.idSummary,
        content: enContent || data.idContent,
      },
      create: {
        projectId: p.id,
        locale: "en",
        title: enTitle || data.idTitle,
        summary: enSummary || data.idSummary,
        content: enContent || data.idContent,
      },
    });

    return p;
  });

  invalidateProjectCache();

  revalidatePath("/");
  revalidatePath("/project");
  revalidatePath(`/project/${savedProject.slug}`);
  revalidatePath("/en");
  revalidatePath("/en/project");
  revalidatePath(`/en/project/${savedProject.slug}`);

  return { success: true, project: savedProject };
}

export async function deleteProjectAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await deleteAndShiftOrders("project", id);

  invalidateProjectCache();

  revalidatePath("/");
  revalidatePath("/project");
  revalidatePath("/en");
  revalidatePath("/en/project");
  return { success: true };
}

// 5. Profile & Translations CRUD
export interface SaveProfileInput {
  avatar: string;
  email: string;
  location: string;
  languages: string[];
  idName: string;
  idRole: string;
  idHeadline: string;
  idSubline: string;
  idIntro: string;
  enName?: string;
  enRole?: string;
  enHeadline?: string;
  enSubline?: string;
  enIntro?: string;
  autoTranslateEn?: boolean;
}

export async function saveProfileAction(data: SaveProfileInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  const enName = data.enName || data.idName;
  let enRole = data.enRole || data.idRole;
  let enHeadline = data.enHeadline || "";
  let enSubline = data.enSubline || "";
  let enIntro = data.enIntro || "";

  if (data.autoTranslateEn) {
    if (data.idRole) enRole = await autoTranslate(data.idRole, "id", "en");
    if (data.idHeadline) enHeadline = await autoTranslate(data.idHeadline, "id", "en");
    if (data.idSubline) enSubline = await autoTranslate(data.idSubline, "id", "en");
    if (data.idIntro) enIntro = await autoTranslate(data.idIntro, "id", "en");
  }

  await prisma.$transaction(async (tx) => {
    const profile = await tx.profile.upsert({
      where: { id: "default" },
      update: {
        avatar: data.avatar,
        email: data.email,
        location: data.location,
        languages: data.languages,
      },
      create: {
        id: "default",
        avatar: data.avatar,
        email: data.email,
        location: data.location,
        languages: data.languages,
      },
    });

    await tx.profileTranslation.upsert({
      where: { profileId_locale: { profileId: profile.id, locale: "id" } },
      update: {
        name: data.idName,
        role: data.idRole,
        headline: data.idHeadline,
        subline: data.idSubline,
        intro: data.idIntro,
      },
      create: {
        profileId: profile.id,
        locale: "id",
        name: data.idName,
        role: data.idRole,
        headline: data.idHeadline,
        subline: data.idSubline,
        intro: data.idIntro,
      },
    });

    await tx.profileTranslation.upsert({
      where: { profileId_locale: { profileId: profile.id, locale: "en" } },
      update: {
        name: enName,
        role: enRole,
        headline: enHeadline,
        subline: enSubline,
        intro: enIntro,
      },
      create: {
        profileId: profile.id,
        locale: "en",
        name: enName,
        role: enRole,
        headline: enHeadline,
        subline: enSubline,
        intro: enIntro,
      },
    });
  });

  invalidateContentCache();

  revalidatePath("/", "layout");
  return { success: true };
}

// 6. Experience CRUD
export interface SaveExperienceInput {
  id?: string;
  company: string;
  timeframe: string;
  category?: "PROFESSIONAL" | "ORGANIZATION";
  order: number;
  images?: unknown;
  idRole: string;
  idAchievements: string[];
  enRole?: string;
  enAchievements?: string[];
  autoTranslateEn?: boolean;
}

export async function saveExperienceAction(data: SaveExperienceInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  const category = data.category ?? "PROFESSIONAL";

  let enRole = data.enRole || data.idRole;
  let enAchievements = data.enAchievements || [];

  if (data.autoTranslateEn || enAchievements.length === 0) {
    enRole = await autoTranslate(data.idRole, "id", "en");
    enAchievements = await Promise.all(
      data.idAchievements.map((item) => autoTranslate(item, "id", "en")),
    );
  }

  await prisma.$transaction(async (tx) => {
    const existing = data.id
      ? await tx.experience.findUnique({
          where: { id: data.id },
          select: { category: true, order: true },
        })
      : null;
    const categoryChanged = existing !== null && existing.category !== category;

    // Leaving a section: close the gap left behind in the old category.
    if (categoryChanged) {
      await tx.experience.updateMany({
        where: { category: existing.category, order: { gt: existing.order } },
        data: { order: { decrement: 1 } },
      });
    }

    // Orders are per category; a category change behaves like a fresh insert.
    await reorderEntities(tx.experience, categoryChanged ? undefined : data.id, data.order, {
      category,
    });

    let expId = data.id;
    if (expId) {
      await tx.experience.update({
        where: { id: expId },
        data: {
          company: data.company,
          timeframe: data.timeframe,
          category,
          order: data.order,
          images: data.images ? (data.images as Prisma.InputJsonValue) : undefined,
        },
      });
    } else {
      const created = await tx.experience.create({
        data: {
          profileId: "default",
          company: data.company,
          timeframe: data.timeframe,
          category,
          order: data.order,
          images: data.images ? (data.images as Prisma.InputJsonValue) : undefined,
        },
      });
      expId = created.id;
    }

    await tx.experienceTranslation.upsert({
      where: { experienceId_locale: { experienceId: expId, locale: "id" } },
      update: { role: data.idRole, achievements: data.idAchievements },
      create: {
        experienceId: expId,
        locale: "id",
        role: data.idRole,
        achievements: data.idAchievements,
      },
    });

    await tx.experienceTranslation.upsert({
      where: { experienceId_locale: { experienceId: expId, locale: "en" } },
      update: { role: enRole, achievements: enAchievements },
      create: { experienceId: expId, locale: "en", role: enRole, achievements: enAchievements },
    });
  });

  invalidateContentCache();

  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

export async function deleteExperienceAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  const target = await prisma.experience.findUnique({
    where: { id },
    select: { category: true },
  });
  await deleteAndShiftOrders("experience", id, target ? { category: target.category } : {});

  invalidateContentCache();

  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

// 7. Certificate CRUD
export interface SaveCertificateInput {
  id?: string;
  title: string;
  issuer: string;
  date: string;
  image: string;
  url?: string;
  order?: number;
}

export async function saveCertificateAction(data: SaveCertificateInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  const targetOrder = data.order ?? 0;

  await prisma.$transaction(async (tx) => {
    await reorderEntities(tx.certificate, data.id, targetOrder);

    if (data.id) {
      await tx.certificate.update({
        where: { id: data.id },
        data: {
          title: data.title,
          issuer: data.issuer,
          date: data.date,
          image: data.image,
          url: data.url || null,
          order: targetOrder,
        },
      });
    } else {
      await tx.certificate.create({
        data: {
          profileId: "default",
          title: data.title,
          issuer: data.issuer,
          date: data.date,
          image: data.image,
          url: data.url || null,
          order: targetOrder,
        },
      });
    }
  });

  invalidateContentCache();

  revalidatePath("/licenses");
  revalidatePath("/en/licenses");
  return { success: true };
}

export async function deleteCertificateAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await deleteAndShiftOrders("certificate", id);

  invalidateContentCache();

  revalidatePath("/licenses");
  revalidatePath("/en/licenses");
  return { success: true };
}

// 8. Social Links CRUD
export interface SocialLinkItem {
  id?: string;
  name: string;
  icon: string;
  link: string;
  essential: boolean;
  order: number;
}

export async function saveSocialLinksAction(links: SocialLinkItem[]) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  await prisma.$transaction(async (tx) => {
    // Delete existing social links for profile default and recreate or replace
    await tx.socialLink.deleteMany({ where: { profileId: "default" } });
    if (links.length > 0) {
      await tx.socialLink.createMany({
        data: links.map((item, idx) => ({
          profileId: "default",
          name: item.name,
          icon: item.icon || "globe",
          link: item.link,
          essential: item.essential ?? true,
          order: item.order ?? idx,
        })),
      });
    }
  });

  invalidateContentCache();
  revalidatePath("/", "layout");
  return { success: true };
}

// 9. Studies CRUD
export interface SaveStudyInput {
  id?: string;
  institution: string;
  timeframe: string;
  order: number;
  images?: unknown;
  idDegree: string;
  idDescription: string;
  enDegree?: string;
  enDescription?: string;
  autoTranslateEn?: boolean;
}

export async function saveStudyAction(data: SaveStudyInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  let enDegree = data.enDegree || data.idDegree;
  let enDescription = data.enDescription || data.idDescription;

  if (data.autoTranslateEn || !enDegree || !enDescription) {
    if (!data.enDegree && data.idDegree) {
      enDegree = await autoTranslate(data.idDegree, "id", "en");
    }
    if (!data.enDescription && data.idDescription) {
      enDescription = await autoTranslate(data.idDescription, "id", "en");
    }
  }

  await prisma.$transaction(async (tx) => {
    await reorderEntities(tx.study, data.id, data.order);

    let studyId = data.id;
    if (studyId) {
      await tx.study.update({
        where: { id: studyId },
        data: {
          institution: data.institution,
          timeframe: data.timeframe,
          order: data.order,
          images: data.images ? (data.images as Prisma.InputJsonValue) : undefined,
        },
      });
    } else {
      const created = await tx.study.create({
        data: {
          profileId: "default",
          institution: data.institution,
          timeframe: data.timeframe,
          order: data.order,
          images: data.images ? (data.images as Prisma.InputJsonValue) : undefined,
        },
      });
      studyId = created.id;
    }

    await tx.studyTranslation.upsert({
      where: { studyId_locale: { studyId, locale: "id" } },
      update: { degree: data.idDegree, description: data.idDescription },
      create: {
        studyId,
        locale: "id",
        degree: data.idDegree,
        description: data.idDescription,
      },
    });

    await tx.studyTranslation.upsert({
      where: { studyId_locale: { studyId, locale: "en" } },
      update: { degree: enDegree, description: enDescription },
      create: {
        studyId,
        locale: "en",
        degree: enDegree,
        description: enDescription,
      },
    });
  });

  invalidateContentCache();
  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

export async function deleteStudyAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await deleteAndShiftOrders("study", id);

  invalidateContentCache();
  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

// 10. Technical Skills CRUD
export interface SaveSkillGroupInput {
  id?: string;
  title: string;
  order: number;
  skills: Array<{ name: string; icon?: string }>;
  idTitle: string;
  idDescription?: string;
  enTitle?: string;
  enDescription?: string;
  autoTranslateEn?: boolean;
}

export async function saveSkillGroupAction(data: SaveSkillGroupInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  let enTitle = data.enTitle || data.idTitle;
  let enDescription = data.enDescription || data.idDescription || "";

  if (data.autoTranslateEn || !enTitle) {
    enTitle = await autoTranslate(data.idTitle, "id", "en");
    if (data.idDescription) {
      enDescription = await autoTranslate(data.idDescription, "id", "en");
    }
  }

  await prisma.$transaction(async (tx) => {
    await reorderEntities(tx.skillGroup, data.id, data.order);

    let groupId = data.id;
    if (groupId) {
      await tx.skillGroup.update({
        where: { id: groupId },
        data: {
          title: data.title,
          order: data.order,
          skills: data.skills as unknown as Prisma.InputJsonValue,
        },
      });
    } else {
      const created = await tx.skillGroup.create({
        data: {
          profileId: "default",
          title: data.title,
          order: data.order,
          skills: data.skills as unknown as Prisma.InputJsonValue,
        },
      });
      groupId = created.id;
    }

    await tx.skillGroupTranslation.upsert({
      where: { skillGroupId_locale: { skillGroupId: groupId, locale: "id" } },
      update: { title: data.idTitle, description: data.idDescription },
      create: {
        skillGroupId: groupId,
        locale: "id",
        title: data.idTitle,
        description: data.idDescription,
      },
    });

    await tx.skillGroupTranslation.upsert({
      where: { skillGroupId_locale: { skillGroupId: groupId, locale: "en" } },
      update: { title: enTitle, description: enDescription },
      create: {
        skillGroupId: groupId,
        locale: "en",
        title: enTitle,
        description: enDescription,
      },
    });
  });

  invalidateContentCache();
  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

export async function deleteSkillGroupAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await deleteAndShiftOrders("skillGroup", id);

  invalidateContentCache();
  revalidatePath("/about");
  revalidatePath("/en/about");
  return { success: true };
}

export async function moveOrderAction(
  entity: "experience" | "certificate" | "project" | "study" | "skillGroup",
  id: string,
  direction: "up" | "down",
) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  const validEntities = ["project", "experience", "certificate", "study", "skillGroup"] as const;
  if (!validEntities.includes(entity)) {
    throw new Error("Invalid entity type");
  }

  await prisma.$transaction(async (tx) => {
    // Experience order is scoped per category (PROFESSIONAL / ORGANIZATION);
    // other entities share one global order.
    const category =
      entity === "experience"
        ? (
            await tx.experience.findUnique({
              where: { id },
              select: { category: true },
            })
          )?.category
        : undefined;

    const txModel = tx[entity] as unknown as {
      findMany(args: {
        where?: Record<string, unknown>;
        orderBy: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>;
        select: { id: true; order: true };
      }): Promise<Array<{ id: string; order: number }>>;
      update(args: { where: { id: string }; data: { order: number } }): Promise<unknown>;
    };
    const allRecords = await txModel.findMany({
      ...(category ? { where: { category } } : {}),
      orderBy:
        entity === "project" ? [{ order: "asc" }, { publishedAt: "desc" }] : { order: "asc" },
      select: { id: true, order: true },
    });

    const currentIndex = allRecords.findIndex((r) => r.id === id);
    if (currentIndex === -1) return;

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= allRecords.length) return;

    const updated = [...allRecords];
    const [moved] = updated.splice(currentIndex, 1);
    updated.splice(targetIndex, 0, moved);

    for (let i = 0; i < updated.length; i++) {
      const expectedOrder = i + 1;
      if (updated[i].order !== expectedOrder) {
        await txModel.update({
          where: { id: updated[i].id },
          data: { order: expectedOrder },
        });
      }
    }
  });

  if (entity === "project") {
    invalidateProjectCache();
    revalidatePath("/");
    revalidatePath("/project");
    revalidatePath("/en");
    revalidatePath("/en/project");
  } else {
    invalidateContentCache();
    revalidatePath("/");
    revalidatePath("/about");
    revalidatePath("/licenses");
    revalidatePath("/en");
    revalidatePath("/en/about");
    revalidatePath("/en/licenses");
  }

  return { success: true };
}

// ---------------------------------------------------------
// 10. Message Rooms & Anonymous Messages Actions
// ---------------------------------------------------------

export interface SaveMessageRoomInput {
  id?: string;
  slug: string;
  title: string;
  description?: string;
  openAt?: string | null;
  closeAt?: string | null;
  isActive: boolean;
}

export async function saveMessageRoomAction(input: SaveMessageRoomInput) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");

  const cleanSlug = input.slug.trim().replace(/^\/+/, "");
  if (!cleanSlug) throw new Error("Slug tidak boleh kosong");

  if (!/^[a-zA-Z0-9_-]+$/.test(cleanSlug)) {
    throw new Error(
      "Slug hanya boleh mengandung huruf, angka, tanda hubung (-), dan garis bawah (_)",
    );
  }

  const reservedSlugs = [
    "admin",
    "api",
    "about",
    "project",
    "licenses",
    "blog",
    "images",
    "id",
    "en",
    "favicon.ico",
  ];
  if (reservedSlugs.includes(cleanSlug.toLowerCase())) {
    throw new Error(`Slug "/${cleanSlug}" adalah kata yang dipesan sistem. Gunakan slug lain.`);
  }

  if (!input.title?.trim()) {
    throw new Error("Judul ruang pesan tidak boleh kosong");
  }

  const existing = await prisma.messageRoom.findUnique({
    where: { slug: cleanSlug },
  });

  if (existing && existing.id !== input.id) {
    throw new Error(`Slug "/${cleanSlug}" sudah digunakan oleh ruang lain`);
  }

  const openDate = input.openAt ? new Date(input.openAt) : null;
  const closeDate = input.closeAt ? new Date(input.closeAt) : null;

  if (openDate && closeDate && closeDate <= openDate) {
    throw new Error("Waktu penutupan harus setelah waktu pembukaan");
  }

  const data = {
    slug: cleanSlug,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    openAt: openDate,
    closeAt: closeDate,
    isActive: input.isActive,
  };

  const room = input.id
    ? await prisma.messageRoom.update({
        where: { id: input.id },
        data,
      })
    : await prisma.messageRoom.create({
        data,
      });

  revalidatePath(`/${cleanSlug}`);
  revalidatePath(`/en/${cleanSlug}`);
  revalidatePath("/admin");

  return { success: true, room };
}

export async function deleteMessageRoomAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await prisma.messageRoom.delete({ where: { id } });
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteAnonymousMessageAction(id: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  await prisma.anonymousMessage.delete({ where: { id } });
  revalidatePath("/admin");
  return { success: true };
}

export async function toggleMessageRoomStatusAction(id: string, isActive: boolean) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  const room = await prisma.messageRoom.update({
    where: { id },
    data: { isActive },
  });
  revalidatePath(`/${room.slug}`);
  revalidatePath(`/en/${room.slug}`);
  revalidatePath("/admin");
  return { success: true, room };
}

export async function getMessageRoomWithMessagesAction(roomId: string) {
  if (!(await verifyAuth())) throw new Error("Unauthorized");
  const room = await prisma.messageRoom.findUnique({
    where: { id: roomId },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
  return { success: true, room };
}
