"use client";

import {
  Avatar,
  Background,
  Button,
  Column,
  Heading,
  HoloFx,
  Input,
  Particle,
  Row,
  SmartLink,
  Text,
} from "@once-ui-system/core";
import type React from "react";
import { useState } from "react";

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/authenticate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        window.location.href = "/admin";
        return;
      }

      setError("Password salah. Silakan coba lagi.");
      setLoading(false);
    } catch {
      setError("Terjadi kesalahan koneksi server.");
      setLoading(false);
    }
  };

  return (
    <Row fill padding="8">
      <Row fill radius="xl" overflow="hidden">
        <Particle
          position="absolute"
          top="0"
          left="0"
          fill
          interactive
          speed={13.33}
          size="1"
          density={200}
          intensity={40}
          pointerEvents="none"
        />
        <HoloFx fill top="0" left="0" position="absolute" texture={{ opacity: 0 }}>
          <Background
            position="absolute"
            top="0"
            left="0"
            gradient={{
              display: true,
              x: 0,
              y: 125,
              colorStart: "accent-solid-strong",
              colorEnd: "static-transparent",
            }}
          />
          <Background
            gradient={{
              display: true,
              x: 125,
              y: 100,
              width: 150,
              height: 150,
              colorStart: "brand-background-strong",
              colorEnd: "static-transparent",
            }}
          />
        </HoloFx>

        <Column fill center padding="16">
          <Column
            as="form"
            onSubmit={handleSubmit}
            fillWidth
            gap="16"
            padding="40"
            maxWidth={32}
            radius="xl"
            background="surface"
            border="neutral-alpha-weak"
          >
            <Column horizontal="center" gap="8" fillWidth>
              <Avatar size="l" value="N" />
              <Heading
                as="h1"
                variant="display-strong-xs"
                align="center"
                onBackground="neutral-strong"
              >
                Najmi CMS
              </Heading>
              <Text variant="body-default-s" onBackground="neutral-medium" align="center">
                Panel kontrol konten dinamis & media
              </Text>
            </Column>

            <Input
              id="admin-pass"
              label="Password Akses"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password admin"
              required
            />

            {error && (
              <Row
                padding="12"
                radius="m"
                background="danger-alpha-weak"
                border="danger-alpha-medium"
              >
                <Text variant="label-default-xs" onBackground="danger-medium">
                  {error}
                </Text>
              </Row>
            )}

            <Button
              type="submit"
              variant="primary"
              size="l"
              fillWidth
              arrowIcon
              label={loading ? "Memverifikasi & Masuk..." : "Masuk ke Dashboard"}
              disabled={loading}
              loading={loading}
            />

            <Row horizontal="center" paddingTop="8" borderTop="neutral-alpha-weak">
              <SmartLink href="/" style={{ textDecoration: "none" }}>
                <Row gap="4" vertical="center">
                  <Text variant="body-default-xs" onBackground="neutral-weak">
                    ← Kembali ke Website Utama
                  </Text>
                </Row>
              </SmartLink>
            </Row>
          </Column>
        </Column>
      </Row>
    </Row>
  );
}
