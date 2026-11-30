// The page has two kinds of address: the home page, optionally at a section
// (#work, #agents), and a project's case study (#/work/<id>). Hash routing
// keeps every address working on GitHub Pages, which has no rewrites.

export const SECTIONS = ["work", "all", "agents", "experience", "contact"] as const;
export type Section = (typeof SECTIONS)[number];

export type Route = { readonly page: "home"; readonly section: Section | undefined } | { readonly page: "project"; readonly id: string };

const PROJECT_PREFIX = "#/work/";

export const projectHref = (id: string): string => `${PROJECT_PREFIX}${id}`;
export const sectionHref = (s: Section): string => `#${s}`;

/** Reads an address. A project that does not exist sends the visitor to the work. */
export function parseRoute(hash: string, exists: (id: string) => boolean): Route {
  if (hash.startsWith(PROJECT_PREFIX)) {
    const id = decodeURIComponent(hash.slice(PROJECT_PREFIX.length)).replace(/\/+$/, "");
    return exists(id) ? { page: "project", id } : { page: "home", section: "work" };
  }
  const name = hash.replace(/^#\/?/, "");
  const section = (SECTIONS as readonly string[]).includes(name) ? (name as Section) : undefined;
  return { page: "home", section };
}
