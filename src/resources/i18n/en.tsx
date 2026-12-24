import type { About, Home, Licenses, Newsletter, Person, Social, Work } from "@/types";
import { Line, Row, Text } from "@once-ui-system/core";

// All content comes from the DB (PostgreSQL via Prisma). This file holds UI labels
// and structure only; profile/social/experience/study/skill/certificate data is empty.
const person: Person = {
  firstName: "",
  lastName: "",
  name: "",
  role: "",
  avatar: "",
  email: "",
  location: "Asia/Jakarta", // Expecting the IANA time zone identifier, e.g., 'Europe/Vienna'
  languages: [],
};

const newsletter: Newsletter = {
  display: true,
  title: <>Follow to {person.lastName}'s Social Media</>,
  description: <>My social media about my life as a student and software engineer</>,
};

const social: Social = [];

const home: Home = {
  path: "/",
  image: "",
  label: "Home",
  title: `${person.firstName} | Portfolio`,
  description: "",
  headline: <></>,
  featured: {
    display: true,
    title: (
      <Row gap="12" vertical="center">
        <strong className="ml-4">Latest Project</strong>{" "}
        <Line background="brand-alpha-strong" vert height="20" />
        <Text marginRight="4" onBackground="brand-medium">
          Featured work
        </Text>
      </Row>
    ),
    href: "/project/",
  },
  subline: <></>,
};

const about: About = {
  path: "/about",
  label: "About",
  title: `About – ${person.name}`,
  description: `Meet ${person.name}, ${person.role} from ${person.location}`,
  tableOfContent: {
    display: true,
    subItems: false,
  },
  avatar: {
    display: true,
  },
  calendar: {
    display: true,
    link: "https://cal.com",
  },
  intro: {
    display: true,
    title: "Introduction",
    description: <></>,
  },
  work: {
    display: true, // set to false to hide this section
    title: "Professional Experience",
    experiences: [],
  },

  organization: {
    display: true, // set to false to hide this section
    title: "Organizational Experience",
    experiences: [],
  },
  studies: {
    display: true, // set to false to hide this section
    title: "Studies",
    institutions: [],
  },
  technical: {
    display: true, // set to false to hide this section
    title: "Technical skills",
    skills: [],
  },
};

const project: Work = {
  path: "/project",
  label: "Project",
  title: `Project – ${person.name}`,
  description: `Design and dev projects by ${person.name}`,
};

const licenses: Licenses = {
  path: "/licenses",
  label: "Licenses & certifications",
  title: `Licenses & certifications – ${person.name}`,
  description: `Professional certifications and achievements by ${person.name}`,
  certificates: [],
};

export { person, social, newsletter, home, about, project, licenses };
