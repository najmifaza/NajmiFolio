"use client";

import { deleteAnonymousMessageAction } from "@/app/admin/actions";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ConfirmDialog from "@/app/admin/components/ConfirmDialog";
import {
  Button,
  Card,
  Column,
  Heading,
  Row,
  SmartLink,
  StatusIndicator,
  Tag,
  Text,
} from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RoomInboxView({ room }: { room: any }) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [messages, setMessages] = useState<any[]>(room.messages || []);

  return (
    <Column gap="20" fillWidth>
      <Row vertical="center" horizontal="between" wrap gap="12">
        <SmartLink href="/admin/rooms" style={{ textDecoration: "none" }}>
          <Button
            type="button"
            variant="secondary"
            size="s"
            prefixIcon="chevronLeft"
            label="Kembali ke Daftar Ruang"
          />
        </SmartLink>

        <SmartLink href={`/${room.slug}`} target="_blank" rel="noopener noreferrer">
          <Button
            type="button"
            variant="tertiary"
            size="s"
            suffixIcon="arrowUpRight"
            label="Buka Form Publik"
          />
        </SmartLink>
      </Row>

      <Card fillWidth padding="24" radius="l">
        <Row fillWidth vertical="center" horizontal="between" wrap gap="12">
          <Column gap="8" flex={1} minWidth="0">
            <Heading as="h2" variant="heading-strong-s" onBackground="neutral-strong">
              {room.title}
            </Heading>
            <Row vertical="center" gap="8" wrap>
              <Text variant="label-default-xs" onBackground="brand-medium">
                /{room.slug}
              </Text>
              <Row vertical="center" gap="4">
                <StatusIndicator color={room.isActive ? "emerald" : "gray"} size="s" />
                <Text variant="label-default-xs" onBackground="neutral-strong">
                  {room.isActive ? "Aktif" : "Nonaktif"}
                </Text>
              </Row>
            </Row>
            {room.description && (
              <Text variant="body-default-xs" onBackground="neutral-weak">
                {room.description}
              </Text>
            )}
          </Column>

          <Tag variant="brand" size="m" label={`${messages.length} Pesan Masuk`} />
        </Row>
      </Card>

      <Column gap="12" fillWidth>
        {messages.length === 0 ? (
          <Card fillWidth padding="48" radius="l" horizontal="center">
            <Text variant="body-default-s" onBackground="neutral-weak">
              Belum ada pesan anonim yang masuk untuk ruang ini.
            </Text>
          </Card>
        ) : (
          messages.map((msg: any) => (
            <Card key={msg.id} fillWidth padding="16" radius="l">
              <Column gap="12" fillWidth>
                <Row vertical="center" horizontal="between" wrap gap="12">
                  <Row vertical="center" gap="12" wrap>
                    <Tag
                      variant={msg.senderTag ? "brand" : "neutral"}
                      size="s"
                      label={msg.senderTag ? msg.senderTag : "Anonim"}
                    />
                    <Text variant="body-default-xs" onBackground="neutral-weak">
                      {new Date(msg.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </Text>
                  </Row>
                  <Button
                    type="button"
                    variant="danger"
                    size="s"
                    label="Hapus"
                    onClick={() =>
                      setConfirmState({
                        title: "Hapus pesan anonim ini?",
                        description: "Tindakan ini tidak dapat dibatalkan.",
                        action: async () => {
                          await deleteAnonymousMessageAction(msg.id);
                          setMessages((prev) => prev.filter((m: any) => m.id !== msg.id));
                          showToast("success", "Pesan berhasil dihapus");
                          router.refresh();
                        },
                      })
                    }
                  />
                </Row>
                <Text
                  variant="body-default-m"
                  onBackground="neutral-strong"
                  style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                >
                  {msg.content}
                </Text>
              </Column>
            </Card>
          ))
        )}
      </Column>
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
