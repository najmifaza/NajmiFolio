"use client";

import { Button, Dialog, Row } from "@once-ui-system/core";

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Hapus",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      isOpen={open}
      onClose={onCancel}
      title={title}
      description={description}
      footer={
        <Row gap="8" horizontal="end" fillWidth>
          <Button variant="secondary" size="s" label="Batal" onClick={onCancel} />
          <Button variant="danger" size="s" label={confirmLabel} onClick={onConfirm} />
        </Row>
      }
    />
  );
}
