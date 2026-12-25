"use client";

import type { IconName } from "@once-ui-system/core";
import {
  Avatar,
  Column,
  Icon,
  IconButton,
  Line,
  Row,
  StatusIndicator,
  Text,
  ToggleButton,
} from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export interface AdminCounts {
  projects: number;
  experiences: number;
  studies: number;
  skills: number;
  certificates: number;
  rooms: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  section: string;
  badge?: string;
}

export default function AdminSidebar({ counts }: { counts: AdminCounts }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      href: "/admin/projects",
      label: "Projects",
      icon: "document",
      section: "Konten",
      badge: String(counts.projects),
    },
    { href: "/admin/profile", label: "Profile & Bio", icon: "person", section: "Konten" },
    {
      href: "/admin/experiences",
      label: "Experiences",
      icon: "calendar",
      section: "Konten",
      badge: String(counts.experiences),
    },
    {
      href: "/admin/studies",
      label: "Studies",
      icon: "world",
      section: "Konten",
      badge: String(counts.studies),
    },
    {
      href: "/admin/skills",
      label: "Technical Skills",
      icon: "sparkle",
      section: "Keahlian",
      badge: String(counts.skills),
    },
    {
      href: "/admin/certificates",
      label: "Certificates",
      icon: "security",
      section: "Keahlian",
      badge: String(counts.certificates),
    },
    {
      href: "/admin/rooms",
      label: "Pesan Anonim",
      icon: "symbol",
      section: "Interaksi",
      badge: String(counts.rooms),
    },
  ];

  const sections = Array.from(new Set(navItems.map((item) => item.section)));

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const go = (href: string) => {
    setMobileOpen(false);
    router.push(href);
  };

  const handleLogout = async () => {
    await fetch("/api/authenticate", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  };

  const SidebarPanel = () => (
    <Column
      fillHeight
      fillWidth
      background="surface"
      border="neutral-alpha-weak"
      radius="l"
      overflowY="auto"
      padding="12"
      gap="16"
    >
      <Column gap="4">
        <Text variant="label-strong-s" onBackground="neutral-strong">
          Najmi CMS
        </Text>
        <Row gap="4" vertical="center">
          <StatusIndicator color="emerald" size="s" ariaLabel="DB live" />
          <Text variant="body-default-xs" onBackground="neutral-weak">
            PostgreSQL Live
          </Text>
        </Row>
      </Column>

      {sections.map((section) => (
        <Column key={section} fillWidth gap="2">
          <Text
            variant="body-default-xs"
            onBackground="neutral-weak"
            marginBottom="4"
            marginLeft="4"
          >
            {section}
          </Text>
          {navItems
            .filter((item) => item.section === section)
            .map((item) => (
              <ToggleButton
                key={item.href}
                fillWidth
                horizontal="start"
                selected={isActive(item.href)}
                onClick={() => go(item.href)}
              >
                <Row fillWidth horizontal="between" vertical="center">
                  <Row gap="12" vertical="center" textVariant="label-default-s">
                    <Icon name={item.icon} size="xs" onBackground="neutral-weak" />
                    {item.label}
                  </Row>
                  {item.badge && (
                    <Text variant="body-default-xs" onBackground="neutral-weak">
                      {item.badge}
                    </Text>
                  )}
                </Row>
              </ToggleButton>
            ))}
        </Column>
      ))}

      <Column fill />
      <Line background="neutral-alpha-weak" />
      <Row fillWidth vertical="center" gap="12">
        <Avatar size="s" value="NF" />
        <Column fillWidth gap="2">
          <Text variant="label-default-s" truncate>
            Admin
          </Text>
          <Text variant="body-default-xs" onBackground="neutral-weak" truncate>
            Najmi CMS
          </Text>
        </Column>
        <IconButton variant="ghost" size="s" icon="enter" tooltip="Keluar" onClick={handleLogout} />
      </Row>
    </Column>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <Column
        m={{ hide: true }}
        style={{ position: "sticky", top: 0, height: "100vh", flexShrink: 0, width: "15rem" }}
      >
        <SidebarPanel />
      </Column>

      {/* Mobile topbar — hidden by default, shown at m and below */}
      <Row
        hide
        m={{ hide: false }}
        fillWidth
        vertical="center"
        horizontal="between"
        paddingX="16"
        paddingY="12"
        background="surface"
        border="neutral-alpha-weak"
        radius="l"
      >
        <Row gap="8" vertical="center">
          <Avatar size="xs" value="NF" />
          <Text variant="label-strong-s" onBackground="neutral-strong">
            Najmi CMS
          </Text>
        </Row>
        <IconButton
          variant="secondary"
          size="s"
          icon={mobileOpen ? "close" : "document"}
          onClick={() => setMobileOpen(!mobileOpen)}
          tooltip="Menu"
        />
      </Row>

      {/* Mobile drawer */}
      {mobileOpen && (
        <Row
          position="fixed"
          fill
          top="0"
          left="0"
          zIndex={9}
          background="overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {mobileOpen && (
        <Column
          position="fixed"
          top="0"
          left="0"
          bottom="0"
          width={15}
          padding="12"
          gap="8"
          background="page"
          zIndex={10}
          overflowY="auto"
        >
          <Row fillWidth horizontal="between" vertical="center" paddingX="4">
            <Text variant="label-strong-s" onBackground="neutral-strong">
              Menu
            </Text>
            <IconButton
              variant="secondary"
              size="s"
              icon="close"
              onClick={() => setMobileOpen(false)}
              tooltip="Tutup"
            />
          </Row>
          <SidebarPanel />
        </Column>
      )}
    </>
  );
}
