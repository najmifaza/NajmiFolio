"use client";

import { deleteProjectAction, moveOrderAction } from "@/app/admin/actions";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ConfirmDialog from "@/app/admin/components/ConfirmDialog";
import OrderButtons from "@/app/admin/components/OrderButtons";
import ProjectForm from "@/app/admin/forms/ProjectForm";
import { Button, Card, Column, InlineCode, Media, Row, Tag, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ProjectsManager({ initialProjects }: { initialProjects: any[] }) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [projects, setProjects] = useState<any[]>(initialProjects);
  const [editingProject, setEditingProject] = useState<any | null>(null);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  const handleMoveOrder = async (id: string, direction: "up" | "down") => {
    if (movingId) return;
    setMovingId(id);

    setProjects((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy.map((it, i) => ({ ...it, order: i + 1 }));
    });

    try {
      await moveOrderAction("project", id, direction);
    } catch {
      showToast("error", "Gagal memperbarui urutan");
      router.refresh();
    } finally {
      setMovingId(null);
    }
  };

  return (
    <Column gap="24" fillWidth>
      <AdminPageHeader
        title="Projects Manager"
        description="Kelola portofolio karya, media cover CDN, dan terjemahan otomatis."
        action={
          !isCreatingProject &&
          !editingProject && (
            <Button
              type="button"
              variant="primary"
              size="m"
              prefixIcon="plus"
              label="Tambah Project Baru"
              onClick={() => {
                setEditingProject(null);
                setIsCreatingProject(true);
              }}
            />
          )
        }
      />

      {isCreatingProject || editingProject ? (
        <ProjectForm
          project={editingProject}
          onCancel={() => {
            setIsCreatingProject(false);
            setEditingProject(null);
          }}
          onSave={(savedProject) => {
            setIsCreatingProject(false);
            setEditingProject(null);
            showToast("success", `Project "${savedProject.slug}" berhasil disimpan!`);
            router.refresh();
          }}
        />
      ) : (
        <Column gap="12" fillWidth>
          {projects.map((proj, index: number) => {
            const idTrans = proj.translations?.find((t: any) => t.locale === "id") || {};
            const enTrans = proj.translations?.find((t: any) => t.locale === "en") || {};
            const coverImg = Array.isArray(proj.images) ? proj.images[0] : "";

            return (
              <Card key={proj.id} fillWidth padding="16" radius="l">
                <Row
                  fillWidth
                  vertical="center"
                  horizontal="between"
                  gap="16"
                  wrap
                  s={{ direction: "column" }}
                >
                  <Row vertical="center" gap="16" flex={1} minWidth="0">
                    <OrderButtons
                      order={proj.order ?? index + 1}
                      isFirst={index === 0}
                      isLast={index === projects.length - 1}
                      disabled={movingId !== null}
                      onUp={() => handleMoveOrder(proj.id, "up")}
                      onDown={() => handleMoveOrder(proj.id, "down")}
                    />
                    {coverImg ? (
                      <Row width={5} height={3.25} radius="s" overflow="hidden">
                        <Media src={coverImg} alt={proj.slug} unoptimized fill />
                      </Row>
                    ) : (
                      <Row
                        width={5}
                        height={3.25}
                        center
                        radius="s"
                        background="neutral-alpha-weak"
                      >
                        <Text variant="body-default-xs" onBackground="neutral-weak">
                          No Media
                        </Text>
                      </Row>
                    )}
                    <Column gap="4" flex={1} minWidth="0">
                      <Row vertical="center" gap="8" wrap>
                        <Text variant="heading-strong-xs" onBackground="neutral-strong">
                          {idTrans.title || proj.slug}
                        </Text>
                        {proj.featured && <Tag variant="brand" size="s" label="Featured" />}
                      </Row>
                      <Text variant="body-default-xs" onBackground="neutral-weak" truncate>
                        <InlineCode>#{proj.order ?? 0}</InlineCode> •{" "}
                        <InlineCode>/{proj.slug}</InlineCode>{" "}
                        {proj.publishedAt &&
                          `• ${new Date(proj.publishedAt).toISOString().split("T")[0]}`}{" "}
                        {enTrans.title && `• EN: ${enTrans.title}`}
                      </Text>
                    </Column>
                  </Row>

                  <Row vertical="center" gap="8" wrap>
                    <Button
                      type="button"
                      variant="secondary"
                      size="s"
                      label="Edit"
                      onClick={() => {
                        setIsCreatingProject(false);
                        setEditingProject(proj);
                      }}
                    />
                    <Button
                      type="button"
                      variant="danger"
                      size="s"
                      label="Hapus"
                      onClick={() =>
                        setConfirmState({
                          title: `Yakin hapus project ${proj.slug}?`,
                          description: "Tindakan ini tidak dapat dibatalkan.",
                          action: async () => {
                            await deleteProjectAction(proj.id);
                            setProjects(projects.filter((p) => p.id !== proj.id));
                            showToast("success", "Project berhasil dihapus");
                            router.refresh();
                          },
                        })
                      }
                    />
                  </Row>
                </Row>
              </Card>
            );
          })}
        </Column>
      )}
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title ?? ""}
        description={confirmState?.description}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          const pending = confirmState;
          setConfirmState(null);
          await pending?.action();
        }}
      />
    </Column>
  );
}
