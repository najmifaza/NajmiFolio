"use client";

import { useAdminToast } from "@/app/admin/components/AdminToast";
import UploadButton from "@/app/admin/components/UploadButton";
import { Button, Card, Column, Heading, Input, Media, Row, Text } from "@once-ui-system/core";
import type React from "react";
import { useState } from "react";
import { type SaveCertificateInput, saveCertificateAction, uploadMediaAction } from "../actions";

export default function CertificateForm({ cert, onCancel, onSave }: any) {
  const { showToast } = useAdminToast();
  const [title, setTitle] = useState(cert?.title || "");
  const [issuer, setIssuer] = useState(cert?.issuer || "");
  const [date, setDate] = useState(cert?.date || "");
  const [image, setImage] = useState(cert?.image || "");
  const [url, setUrl] = useState(cert?.url || "");
  const [order, setOrder] = useState(cert?.order ?? 1);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    const res = await uploadMediaAction(formData);
    if (res.success && res.url) {
      setImage(res.url);
    } else {
      showToast("error", `Upload sertifikat gagal: ${res.error || "Unknown error"}`);
    }
    setUploading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !issuer || !image) {
      showToast("error", "Judul, penerbit, dan gambar sertifikat wajib diisi!");
      return;
    }

    setSaving(true);
    try {
      const payload: SaveCertificateInput = {
        id: cert?.id,
        title,
        issuer,
        date,
        image,
        url: url || undefined,
        order: Number(order),
      };

      await saveCertificateAction(payload);
      onSave();
    } catch (err: any) {
      showToast("error", `Gagal simpan sertifikat: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card fillWidth padding="24" radius="l">
      <Column as="form" onSubmit={handleSubmit} fillWidth gap="24">
        <Heading as="h2" variant="heading-strong-s" onBackground="neutral-strong">
          {cert ? "Edit Sertifikat" : "Tambah Sertifikat Baru"}
        </Heading>

        <Row gap="16" wrap fillWidth>
          <Column gap="8" flex={1} minWidth={13.75}>
            <Input
              id="cert-title"
              label="Judul Sertifikat *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </Column>
          <Column gap="8" flex={1} minWidth={11.25}>
            <Input
              id="cert-issuer"
              label="Penerbit (Issuer) *"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder="IBM / Dicoding / BEM-U"
              required
            />
          </Column>
          <Column gap="8" flex={1} minWidth={9.375}>
            <Input
              id="cert-date"
              label="Periode / Tanggal"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="Nov 2025"
              required
            />
          </Column>
          <Column gap="8" flex={1} minWidth={12.5}>
            <Input
              id="cert-url"
              label="Credential URL (Opsional)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://credly.com/... atau https://dicoding.com/..."
            />
          </Column>
          <Column gap="8" flex={1} minWidth={7.5}>
            <Input
              id="cert-order"
              label="Urutan Tampil"
              type="number"
              value={String(order)}
              onChange={(e) => setOrder(Number(e.target.value))}
              required
            />
          </Column>
        </Row>

        {/* Certificate Image Upload */}
        <Column gap="8" fillWidth>
          <Text variant="label-default-s" onBackground="neutral-medium">
            File / Gambar Sertifikat (CDN) *
          </Text>
          <Row vertical="center" gap="16" wrap>
            {image && (
              <Row width={5} height={4} radius="s" overflow="hidden" border="neutral-alpha-weak">
                <Media src={image} alt="Preview" unoptimized fill objectFit="contain" />
              </Row>
            )}
            <UploadButton
              accept="image/*"
              label={uploading ? "Mengunggah..." : "Upload Gambar Sertifikat"}
              loading={uploading}
              onFile={handleUploadImage}
            />
          </Row>
        </Column>

        <Row horizontal="end" gap="12" paddingTop="16" borderTop="neutral-alpha-weak">
          <Button type="button" variant="secondary" size="m" label="Batal" onClick={onCancel} />
          <Button
            type="submit"
            variant="primary"
            size="m"
            label={saving ? "Menyimpan..." : "Simpan Sertifikat"}
            disabled={saving}
            loading={saving}
          />
        </Row>
      </Column>
    </Card>
  );
}
