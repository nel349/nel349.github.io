// The "All work" index: every project, filtered by kind. Pure, so the counts
// on the filter buttons are tested against the list they filter.

import { KIND_LABEL, type Project, type ProjectKind } from "./data/profile";

export type Filter = "all" | ProjectKind;

export interface FilterOption {
  readonly filter: Filter;
  readonly label: string;
  readonly count: number;
}

const ORDER: readonly ProjectKind[] = ["agents", "zk", "mobile", "tools", "other"];

/** "All" first, then every kind that has at least one project. */
export function filterOptions(list: readonly Project[]): FilterOption[] {
  const kinds = ORDER.filter((k) => list.some((p) => p.kind === k));
  return [{ filter: "all", label: "All", count: list.length }, ...kinds.map((k) => ({ filter: k, label: KIND_LABEL[k], count: list.filter((p) => p.kind === k).length }))];
}

export function applyFilter(list: readonly Project[], filter: Filter): readonly Project[] {
  return filter === "all" ? list : list.filter((p) => p.kind === filter);
}
