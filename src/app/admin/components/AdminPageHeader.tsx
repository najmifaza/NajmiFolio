"use client";

import { Column, Fade, Heading, Line, Row, Text } from "@once-ui-system/core";
import type { ReactNode } from "react";

export default function AdminPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Column
      position="sticky"
      top="0"
      zIndex={2}
      fillWidth
      gap="12"
      paddingTop="16"
      paddingBottom="16"
      background="page"
    >
      <Fade fill position="absolute" top="0" base="page" />
      <Row fillWidth horizontal="between" vertical="center" wrap gap="16">
        <Column gap="4" flex={1}>
          <Heading as="h1" variant="heading-strong-xl" onBackground="neutral-strong">
            {title}
          </Heading>
          {description && (
            <Text variant="body-default-s" onBackground="neutral-weak">
              {description}
            </Text>
          )}
        </Column>
        {action}
      </Row>
      <Line background="neutral-alpha-weak" />
    </Column>
  );
}
