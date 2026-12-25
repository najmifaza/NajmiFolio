"use client";

import { deleteExperienceAction, moveOrderAction } from "@/app/admin/actions";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ConfirmDialog from "@/app/admin/components/ConfirmDialog";
import OrderButtons from "@/app/admin/components/OrderButtons";
import ExperienceForm from "@/app/admin/forms/ExperienceForm";
import { Button, Card, Column, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Category = "PROFESSIONAL" | "ORGANIZATION";

const SECTIONS: Array<{ category: Category; label: string }> = [
  { category: "PROFESSIONAL", label: "Pengalaman Profesional" },
  { category: "ORGANIZATION", label: "Pengalaman Organisasi" },
];

function categoryOf(exp: any): Category {
  return exp.category === "ORGANIZATION" ? "ORGANIZATION" : "PROFESSIONAL";
}

export default function ExperiencesManager({
  initialExperiences,
}: {
  initialExperiences: any[];
}) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [experiences, setExperiences] = useState<any[]>(initialExperiences);
  const [editingExperience, setEditingExperience] = useState<any | null>(null);
  const [isCreatingExperience, setIsCreatingExperience] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);

  useEffect(() => {
    setExperiences(initialExperiences);
  }, [initialExperiences]);

  const handleMoveOrder = async (id: string, direction: "up" | "down") => {
    if (movingId) return;
    setMovingId(id);

    // Orders are per category: swap with the neighbour inside the same section only.
    setExperiences((prev) => {
      const moving = prev.find((item) => item.id === id);
      if (!moving) return prev;
      const category = categoryOf(moving);
      const group = prev
        .filter((item) => categoryOf(item) === category)
        .sort((a, b) => a.order - b.order);
      const idx = group.findIndex((item) => item.id === id);
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (idx === -1 || targetIdx < 0 || targetIdx >= group.length) return prev;

      const [item] = group.splice(idx, 1);
      group.splice(targetIdx, 0, item);
      const newOrders = new Map(group.map((it, i) => [it.id, i + 1]));

      return prev.map((it) => (newOrders.has(it.id) ? { ...it, order: newOrders.get(it.id) } : it));
    });

    try {
      await moveOrderAction("experience", id, direction);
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
        title="Pengalaman Profesional & Organisasi"
        description="Urutan diatur per section. Section di halaman About ditentukan oleh kategori tiap entri."
        action={
          !isCreatingExperience &&
          !editingExperience && (
            <Button
              type="button"
              variant="primary"
              size="m"
              prefixIcon="plus"
              label="Tambah Pengalaman"
              onClick={() => {
                setEditingExperience(null);
                setIsCreatingExperience(true);
              }}
            />
          )
        }
      />

      {isCreatingExperience || editingExperience ? (
        <ExperienceForm
          experience={editingExperience}
          onCancel={() => {
            setIsCreatingExperience(false);
            setEditingExperience(null);
          }}
          onSave={() => {
            setIsCreatingExperience(false);
            setEditingExperience(null);
            showToast("success", "Pengalaman berhasil disimpan!");
            router.refresh();
          }}
        />
      ) : (
        SECTIONS.map(({ category, label }) => {
          const group = experiences
            .filter((exp: any) => categoryOf(exp) === category)
            .sort((a: any, b: any) => a.order - b.order);
          if (group.length === 0) return null;

          return (
            <Column key={category} gap="12" fillWidth>
              <Text variant="label-strong-m" onBackground="neutral-strong">
                {label}
              </Text>
              {group.map((exp: any, index: number) => {
                const idTrans = exp.translations?.find((t: any) => t.locale === "id") || {};
                return (
                  <Card key={exp.id} fillWidth padding="16" radius="l">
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
                          order={exp.order ?? index + 1}
                          isFirst={index === 0}
                          isLast={index === group.length - 1}
                          disabled={movingId !== null}
                          onUp={() => handleMoveOrder(exp.id, "up")}
                          onDown={() => handleMoveOrder(exp.id, "down")}
                        />
                        <Column gap="2" flex={1} minWidth="0">
                          <Text variant="heading-strong-xs" onBackground="neutral-strong">
                            {exp.company}
                          </Text>
                          <Text variant="body-default-xs" onBackground="neutral-weak">
                            {idTrans.role} • {exp.timeframe}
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
                            setIsCreatingExperience(false);
                            setEditingExperience(exp);
                          }}
                        />
                        <Button
                          type="button"
                          variant="danger"
                          size="s"
                          label="Hapus"
                          onClick={() =>
                            setConfirmState({
                              title: `Hapus pengalaman ${exp.company}?`,
                              description: "Tindakan ini tidak dapat dibatalkan.",
                              action: async () => {
                                await deleteExperienceAction(exp.id);
                                setExperiences(experiences.filter((e: any) => e.id !== exp.id));
                                showToast("success", "Pengalaman berhasil dihapus");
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
          );
        })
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
