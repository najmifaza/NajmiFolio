"use client";

import { deleteMessageRoomAction } from "@/app/admin/actions";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { useAdminToast } from "@/app/admin/components/AdminToast";
import ConfirmDialog from "@/app/admin/components/ConfirmDialog";
import RoomForm from "@/app/admin/forms/RoomForm";
import {
  Button,
  Card,
  Column,
  Icon,
  Row,
  SmartLink,
  StatusIndicator,
  Tag,
  Text,
} from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function RoomsManager({ initialRooms }: { initialRooms: any[] }) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [rooms, setRooms] = useState<any[]>(initialRooms);
  const [editingRoom, setEditingRoom] = useState<any | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    setRooms(initialRooms);
  }, [initialRooms]);

  return (
    <Column gap="24" fillWidth>
      <AdminPageHeader
        title="Ruang Pesan Anonim"
        description="Kelola slug ruang untuk praktikan kirim pesan anonim, jadwal buka-tutup, dan status aktif."
        action={
          !isCreatingRoom &&
          !editingRoom && (
            <Button
              type="button"
              variant="primary"
              size="m"
              prefixIcon="plus"
              label="Buat Ruang Pesan Baru"
              onClick={() => {
                setIsCreatingRoom(true);
                setEditingRoom(null);
              }}
            />
          )
        }
      />

      {(isCreatingRoom || editingRoom) && (
        <RoomForm
          room={editingRoom}
          onCancel={() => {
            setIsCreatingRoom(false);
            setEditingRoom(null);
          }}
          onSave={() => {
            setIsCreatingRoom(false);
            setEditingRoom(null);
            showToast("success", "Ruang pesan berhasil disimpan!");
            router.refresh();
          }}
        />
      )}

      {rooms.length === 0 && !isCreatingRoom && (
        <Card fillWidth padding="48" radius="l" horizontal="center">
          <Text variant="body-default-s" onBackground="neutral-weak">
            Belum ada ruang pesan anonim. Klik &quot;+ Buat Ruang Pesan Baru&quot; untuk membuat.
          </Text>
        </Card>
      )}

      <Column gap="12" fillWidth>
        {rooms.map((room) => {
          const now = new Date();
          const notYetOpen = room.openAt && now < new Date(room.openAt);
          const isClosed = room.closeAt && now > new Date(room.closeAt);
          let scheduleText = "Menerima Pesan";
          let indicatorColor: "green" | "yellow" | "red" | "gray" = "green";

          if (!room.isActive) {
            scheduleText = "Nonaktif";
            indicatorColor = "gray";
          } else if (notYetOpen) {
            scheduleText = `Buka: ${new Date(room.openAt).toLocaleString("id-ID", {
              dateStyle: "short",
              timeStyle: "short",
            })}`;
            indicatorColor = "yellow";
          } else if (isClosed) {
            scheduleText = `Tutup: ${new Date(room.closeAt).toLocaleString("id-ID", {
              dateStyle: "short",
              timeStyle: "short",
            })}`;
            indicatorColor = "red";
          }

          return (
            <Card key={room.id} fillWidth padding="16" radius="l">
              <Row
                fillWidth
                vertical="center"
                horizontal="between"
                gap="16"
                wrap
                s={{ direction: "column" }}
              >
                <Column gap="8" flex={1} minWidth="0">
                  <Row vertical="center" gap="12" wrap>
                    <Text variant="heading-strong-xs" onBackground="neutral-strong">
                      {room.title}
                    </Text>
                    <Row vertical="center" gap="8">
                      <StatusIndicator color={indicatorColor} size="s" />
                      <Text variant="label-default-xs" onBackground="neutral-strong">
                        {scheduleText}
                      </Text>
                    </Row>
                  </Row>

                  <Row vertical="center" gap="12" wrap>
                    <Text variant="label-default-s" onBackground="brand-medium">
                      /{room.slug}
                    </Text>
                    <Button
                      type="button"
                      variant="secondary"
                      size="s"
                      prefixIcon={copiedSlug === room.slug ? "check" : "copy"}
                      label={copiedSlug === room.slug ? "Tersalin!" : "Salin Link"}
                      onClick={() => {
                        const fullUrl = `${window.location.origin}/${room.slug}`;
                        navigator.clipboard.writeText(fullUrl);
                        setCopiedSlug(room.slug);
                        setTimeout(() => setCopiedSlug(null), 2000);
                      }}
                    />
                    <SmartLink href={`/${room.slug}`} target="_blank" rel="noopener noreferrer">
                      <Row gap="4" vertical="center">
                        <Text variant="label-default-xs" onBackground="neutral-weak">
                          Buka
                        </Text>
                        <Icon name="arrowUpRight" size="xs" onBackground="neutral-weak" />
                      </Row>
                    </SmartLink>
                  </Row>

                  {room.description && (
                    <Text variant="body-default-xs" onBackground="neutral-weak">
                      {room.description}
                    </Text>
                  )}
                </Column>

                <Row vertical="center" gap="8" wrap>
                  <SmartLink href={`/admin/rooms/${room.id}`} style={{ textDecoration: "none" }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="s"
                      label={`Inbox (${room.messages?.length ?? room._count?.messages ?? 0})`}
                    />
                  </SmartLink>
                  <Button
                    type="button"
                    variant="secondary"
                    size="s"
                    label="Edit"
                    onClick={() => {
                      setIsCreatingRoom(false);
                      setEditingRoom(room);
                    }}
                  />
                  <Button
                    type="button"
                    variant="danger"
                    size="s"
                    label="Hapus"
                    onClick={() =>
                      setConfirmState({
                        title: `Hapus ruang "${room.title}" beserta seluruh pesannya?`,
                        description: "Tindakan ini tidak dapat dibatalkan.",
                        action: async () => {
                          await deleteMessageRoomAction(room.id);
                          setRooms(rooms.filter((r) => r.id !== room.id));
                          showToast("success", "Ruang pesan dihapus");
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
