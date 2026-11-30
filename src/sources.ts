// Where a cited passage sends the visitor: a project to its case study (or
// to the index, when it has none), everything about Norman himself to the
// experience section.

import { findProject, shortName } from "./data/profile";
import { projectHref, sectionHref } from "./route";

export interface SourceLink {
  readonly label: string;
  readonly href: string;
}

export function sourceLink(id: string): SourceLink | undefined {
  const [kind, rest] = id.includes(":") ? (id.split(/:(.*)/s) as [string, string]) : [id, ""];
  if (kind === "project") {
    const p = findProject(rest);
    if (!p) return undefined;
    return { label: shortName(p), href: p.feature ? projectHref(p.id) : sectionHref("all") };
  }
  if (kind === "role") return { label: "Experience", href: sectionHref("experience") };
  if (kind === "contact") return { label: "Contact", href: sectionHref("contact") };
  if (kind === "overview") return { label: rest === "work" ? "Experience" : "All work", href: sectionHref(rest === "work" ? "experience" : "all") };
  if (kind === "summary" || kind === "education" || kind === "skills" || kind === "wins") return { label: "Experience", href: sectionHref("experience") };
  return undefined;
}

/** Each destination once, in the order cited. */
export function sourceLinks(ids: readonly string[]): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const id of ids) {
    const l = sourceLink(id);
    if (l && !seen.has(l.href + l.label)) {
      seen.add(l.href + l.label);
      out.push(l);
    }
  }
  return out;
}
