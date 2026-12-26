"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Fade, Flex, Line, Row, ToggleButton } from "@once-ui-system/core";

import { normalizeLocalePath } from "@/lib/locale-path";
import { display, routes } from "@/resources";
import styles from "./Header.module.scss";
import { useDictionary, useLanguage } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

type TimeDisplayProps = {
  timeZone: string;
  locale?: string;
};

const timeFormatters = new Map<string, Intl.DateTimeFormat>();

function getTimeFormatter(locale: string, timeZone: string) {
  const key = `${locale}|${timeZone}`;
  let formatter = timeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    timeFormatters.set(key, formatter);
  }
  return formatter;
}

const TimeDisplay: React.FC<TimeDisplayProps> = ({ timeZone, locale = "en-GB" }) => {
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const formatter = getTimeFormatter(locale, timeZone);
    const updateTime = () => setCurrentTime(formatter.format(new Date()));
    let intervalId: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      if (intervalId !== undefined) return;
      updateTime();
      intervalId = setInterval(updateTime, 1000);
    };
    const stop = () => {
      if (intervalId !== undefined) clearInterval(intervalId);
      intervalId = undefined;
    };
    const onVisibilityChange = () => (document.hidden ? stop() : start());

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [timeZone, locale]);

  return <>{currentTime}</>;
};

export default TimeDisplay;

export const Header = () => {
  const pathname = usePathname() ?? "";
  const dict = useDictionary();
  const { language } = useLanguage();
  const { person, about, project, licenses } = dict;

  const currentPath = normalizeLocalePath(pathname);
  const isEn = language === "en";
  const homeHref = isEn ? "/en" : "/";
  const aboutHref = isEn ? "/en/about" : "/about";
  const projectHref = isEn ? "/en/project" : "/project";
  const licensesHref = isEn ? "/en/licenses" : "/licenses";

  const isHomeSelected = currentPath === "/" || currentPath === "/en";
  const isAboutSelected = currentPath === "/about" || currentPath === "/en/about";
  const isProjectSelected =
    currentPath === "/project" ||
    currentPath.startsWith("/project/") ||
    currentPath === "/en/project" ||
    currentPath.startsWith("/en/project/");
  const isLicensesSelected =
    currentPath === "/licenses" ||
    currentPath.startsWith("/licenses/") ||
    currentPath === "/en/licenses" ||
    currentPath.startsWith("/en/licenses/");

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <Fade s={{ hide: true }} fillWidth position="fixed" height="80" zIndex={9} />
      <Fade
        hide
        s={{ hide: false }}
        fillWidth
        position="fixed"
        bottom="0"
        to="top"
        height="80"
        zIndex={9}
      />
      <Row
        fitHeight
        className={styles.position}
        position="sticky"
        as="header"
        zIndex={9}
        fillWidth
        padding="8"
        horizontal="center"
        data-border="rounded"
        s={{
          position: "fixed",
        }}
      >
        <Row paddingLeft="12" fillWidth vertical="center" textVariant="body-default-s">
          {display.location && <Row s={{ hide: true }}>{person.location}</Row>}
        </Row>
        <Row fillWidth horizontal="center">
          <Row
            background="page"
            border="neutral-alpha-weak"
            radius="m-4"
            shadow="l"
            padding="4"
            horizontal="center"
            zIndex={1}
            style={{ transform: "scale(1.15)", margin: "5px" }}
          >
            <Row gap="4" vertical="center" textVariant="body-default-s" suppressHydrationWarning>
              {routes["/"] && (
                <ToggleButton prefixIcon="home" href={homeHref} selected={isHomeSelected} />
              )}
              <Line background="neutral-alpha-medium" vert maxHeight="24" />
              {routes["/about"] && (
                <>
                  <Row s={{ hide: true }}>
                    <ToggleButton
                      prefixIcon="person"
                      href={aboutHref}
                      label={about.label}
                      selected={isAboutSelected}
                    />
                  </Row>
                  <Row hide s={{ hide: false }}>
                    <ToggleButton prefixIcon="person" href={aboutHref} selected={isAboutSelected} />
                  </Row>
                </>
              )}
              {routes["/project"] && (
                <>
                  <Row s={{ hide: true }}>
                    <ToggleButton
                      prefixIcon="grid"
                      href={projectHref}
                      label={project.label}
                      selected={isProjectSelected}
                    />
                  </Row>
                  <Row hide s={{ hide: false }}>
                    <ToggleButton
                      prefixIcon="grid"
                      href={projectHref}
                      selected={isProjectSelected}
                    />
                  </Row>
                </>
              )}

              {routes["/licenses"] && (
                <>
                  <Row s={{ hide: true }}>
                    <ToggleButton
                      prefixIcon="document"
                      href={licensesHref}
                      label={licenses.label}
                      selected={isLicensesSelected}
                    />
                  </Row>
                  <Row hide s={{ hide: false }}>
                    <ToggleButton
                      prefixIcon="document"
                      href={licensesHref}
                      selected={isLicensesSelected}
                    />
                  </Row>
                </>
              )}
              {display.themeSwitcher && (
                <>
                  <Line background="neutral-alpha-medium" vert maxHeight="24" />
                  <ThemeToggle />
                  <LanguageToggle />
                </>
              )}
            </Row>
          </Row>
        </Row>
        <Flex fillWidth horizontal="end" vertical="center">
          <Flex
            paddingRight="12"
            horizontal="end"
            vertical="center"
            textVariant="body-default-s"
            gap="20"
          >
            <Flex s={{ hide: true }}>
              {display.time && <TimeDisplay timeZone={person.location} />}
            </Flex>
          </Flex>
        </Flex>
      </Row>
    </>
  );
};
