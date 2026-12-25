"use client";

import { deleteCertificateAction, moveOrderAction } from "@/app/admin/actions";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ConfirmDialog from "@/app/admin/components/ConfirmDialog";
import OrderButtons from "@/app/admin/components/OrderButtons";
import CertificateForm from "@/app/admin/forms/CertificateForm";
import { Button, Card, Column, Media, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function CertificatesManager({
  initialCertificates,
}: {
  initialCertificates: any[];
}) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [certificates, setCertificates] = useState<any[]>(initialCertificates);
  const [editingCertificate, setEditingCertificate] = useState<any | null>(null);
  const [isCreatingCertificate, setIsCreatingCertificate] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);

  useEffect(() => {
    setCertificates(initialCertificates);
  }, [initialCertificates]);

  const handleMoveOrder = async (id: string, direction: "up" | "down") => {
    if (movingId) return;
    setMovingId(id);

    setCertificates((prev) => {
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
      await moveOrderAction("certificate", id, direction);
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
        title="Certificates & Licenses"
        description="Kelola sertifikasi keahlian dan bukti badge kredensial."
        action={
          !isCreatingCertificate &&
          !editingCertificate && (
            <Button
              type="button"
              variant="primary"
              size="m"
              prefixIcon="plus"
              label="Tambah Sertifikat"
              onClick={() => {
                setEditingCertificate(null);
                setIsCreatingCertificate(true);
              }}
            />
          )
        }
      />

      {isCreatingCertificate || editingCertificate ? (
        <CertificateForm
          cert={editingCertificate}
          onCancel={() => {
            setIsCreatingCertificate(false);
            setEditingCertificate(null);
          }}
          onSave={() => {
            setIsCreatingCertificate(false);
            setEditingCertificate(null);
            showToast("success", "Sertifikat berhasil disimpan!");
            router.refresh();
          }}
        />
      ) : (
        <Column gap="12" fillWidth>
          {certificates.map((cert: any, index: number) => (
            <Card key={cert.id} fillWidth padding="16" radius="l">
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
                    order={cert.order ?? index + 1}
                    isFirst={index === 0}
                    isLast={index === certificates.length - 1}
                    disabled={movingId !== null}
                    onUp={() => handleMoveOrder(cert.id, "up")}
                    onDown={() => handleMoveOrder(cert.id, "down")}
                  />
                  {cert.image && (
                    <Row
                      width={4}
                      height={3}
                      radius="s"
                      overflow="hidden"
                      background="neutral-alpha-weak"
                      border="neutral-alpha-weak"
                    >
                      <Media
                        src={cert.image}
                        alt={cert.title}
                        unoptimized
                        fill
                        objectFit="contain"
                      />
                    </Row>
                  )}
                  <Column gap="2" flex={1} minWidth="0">
                    <Text variant="heading-strong-xs" onBackground="neutral-strong">
                      {cert.title}
                    </Text>
                    <Text variant="body-default-xs" onBackground="neutral-weak">
                      {cert.issuer} • {cert.date}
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
                      setIsCreatingCertificate(false);
                      setEditingCertificate(cert);
                    }}
                  />
                  <Button
                    type="button"
                    variant="danger"
                    size="s"
                    label="Hapus"
                    onClick={() =>
                      setConfirmState({
                        title: `Hapus sertifikat ${cert.title}?`,
                        description: "Tindakan ini tidak dapat dibatalkan.",
                        action: async () => {
                          await deleteCertificateAction(cert.id);
                          setCertificates(certificates.filter((c: any) => c.id !== cert.id));
                          showToast("success", "Sertifikat dihapus");
                          router.refresh();
                        },
                      })
                    }
                  />
                </Row>
              </Row>
            </Card>
          ))}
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
