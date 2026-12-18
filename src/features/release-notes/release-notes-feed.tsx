"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { useSearchParams } from "next/navigation";
import { Check, ChevronDown, Link2, Search, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  releaseNoteAreas,
  type ReleaseNoteArea,
} from "@/features/release-notes/release-notes-data";
import type { ReleaseNoteImage } from "@/features/release-notes/release-notes-images";
import styles from "@/features/release-notes/release-notes.module.css";

export type ReleaseNoteType = "feature" | "enhancement";

export type ReleaseNoteEntry = {
  /** Anchor id, unique across the page, e.g. `december-2026--fabric-in-chatgpt`. */
  id: string;
  monthId: string;
  monthLabel: string;
  dateLabel: string;
  dateTime: string;
  type: ReleaseNoteType;
  areas: ReleaseNoteArea[];
  /** A feature crop in light and dark, for some new features. */
  image?: ReleaseNoteImage;
  title: string;
  description: string;
};

export type ReleaseNoteMonth = { id: string; label: string };

type Filters = {
  type: ReleaseNoteType[];
  area: ReleaseNoteArea[];
  month: string[];
};

type FilterKey = keyof Filters;

/** The part of URLSearchParams this page reads. */
type SearchParamsLike = Pick<URLSearchParams, "getAll">;

const PAGE_SIZE = 20;

const typeOptions: { id: ReleaseNoteType; label: string }[] = [
  { id: "feature", label: "New feature" },
  { id: "enhancement", label: "Enhancement" },
];

const typeLabel = Object.fromEntries(
  typeOptions.map(({ id, label }) => [id, label]),
) as Record<ReleaseNoteType, string>;

const areaLabel = Object.fromEntries(
  releaseNoteAreas.map(({ id, label }) => [id, label]),
) as Record<ReleaseNoteArea, string>;

const emptyFilters: Filters = { type: [], area: [], month: [] };

function readFilters(
  params: SearchParamsLike | null,
  months: ReleaseNoteMonth[],
): Filters {
  if (!params) return emptyFilters;
  const pick = <T extends string>(key: FilterKey, allowed: readonly T[]) =>
    params.getAll(key).filter((value): value is T =>
      (allowed as readonly string[]).includes(value),
    );
  return {
    type: pick(
      "type",
      typeOptions.map(({ id }) => id),
    ),
    area: pick(
      "area",
      releaseNoteAreas.map(({ id }) => id),
    ),
    month: pick(
      "month",
      months.map(({ id }) => id),
    ),
  };
}

function writeFilters(filters: Filters) {
  const params = new URLSearchParams();
  for (const key of ["type", "area", "month"] as const) {
    for (const value of filters[key]) params.append(key, value);
  }
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
}

function matches(entry: ReleaseNoteEntry, filters: Filters, query: string) {
  if (filters.type.length && !filters.type.includes(entry.type)) return false;
  if (
    filters.area.length &&
    !entry.areas.some((area) => filters.area.includes(area))
  ) {
    return false;
  }
  if (filters.month.length && !filters.month.includes(entry.monthId)) {
    return false;
  }
  if (!query) return true;
  const haystack = [
    entry.title,
    entry.description,
    typeLabel[entry.type],
    entry.monthLabel,
    ...entry.areas.map((area) => areaLabel[area]),
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

function useCopied() {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      // Clipboard can be blocked (e.g. an insecure context); nothing to show.
    }
  };

  return { copied, copy };
}

function FilterGroup({
  label,
  selected,
  open,
  onToggle,
  children,
}: {
  label: string;
  selected: number;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details
      className={styles.filterGroup}
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className={styles.filterSummary}>
        <span>
          {label}
          {selected ? (
            <span className={styles.filterGroupCount}> ({selected})</span>
          ) : null}
        </span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className={styles.filterOptions}>{children}</div>
    </details>
  );
}

function FilterOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.filterOption}>
      <Checkbox checked={checked} onCheckedChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

export function ReleaseNotesFeed({
  entries,
  months,
  params,
}: {
  entries: ReleaseNoteEntry[];
  months: ReleaseNoteMonth[];
  params: SearchParamsLike | null;
}) {
  const filters = readFilters(params, months);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [openGroups, setOpenGroups] = useState<Set<FilterKey>>(
    () =>
      new Set(
        (Object.keys(filters) as FilterKey[]).filter(
          (key) => filters[key].length,
        ),
      ),
  );
  const { copied, copy } = useCopied();

  const trimmedQuery = query.trim();
  const filtered = entries.filter((entry) =>
    matches(entry, filters, trimmedQuery),
  );
  const visible = filtered.slice(0, visibleCount);
  const activeCount =
    filters.type.length + filters.area.length + filters.month.length;

  // Group the visible entries by month, keeping page order.
  const groups: {
    month: ReleaseNoteMonth;
    dateTime: string;
    dateLabel: string;
    entries: ReleaseNoteEntry[];
  }[] = [];
  for (const entry of visible) {
    const last = groups.at(-1);
    if (last && last.month.id === entry.monthId) {
      last.entries.push(entry);
    } else {
      groups.push({
        month: { id: entry.monthId, label: entry.monthLabel },
        dateTime: entry.dateTime,
        dateLabel: entry.dateLabel,
        entries: [entry],
      });
    }
  }

  // A link to an entry or a month further down the list reveals it first.
  useEffect(() => {
    let frame = 0;
    const reveal = () => {
      const target = decodeURIComponent(window.location.hash.slice(1));
      const index = target
        ? entries.findIndex(
            (entry) => entry.id === target || entry.monthId === target,
          )
        : -1;
      if (index < 0) return;
      // Show the page holding it, then scroll once React has rendered it.
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        setVisibleCount((count) =>
          Math.max(count, Math.ceil((index + 1) / PAGE_SIZE) * PAGE_SIZE),
        );
        frame = window.requestAnimationFrame(() => {
          document.getElementById(target)?.scrollIntoView({ block: "start" });
        });
      });
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => {
      window.removeEventListener("hashchange", reveal);
      window.cancelAnimationFrame(frame);
    };
  }, [entries]);

  // When the results change while the reader is far down the list, bring
  // the top of the list back into view so the first match (or the empty
  // state) is not left above the fold.
  const feedRef = useRef<HTMLElement>(null);
  const showTopOfFeed = () => {
    const feed = feedRef.current;
    if (feed && feed.getBoundingClientRect().top < 0) {
      feed.scrollIntoView({ block: "start" });
    }
  };

  const setFilters = (next: Filters) => {
    setVisibleCount(PAGE_SIZE);
    writeFilters(next);
    showTopOfFeed();
  };

  const toggle = <K extends FilterKey>(
    key: K,
    value: Filters[K][number],
    on: boolean,
  ) => {
    const current = filters[key] as string[];
    const nextValues = on
      ? [...new Set([...current, value])]
      : current.filter((item) => item !== value);
    setFilters({ ...filters, [key]: nextValues });
  };

  const showOnly = <K extends FilterKey>(key: K, value: Filters[K][number]) => {
    if ((filters[key] as string[]).includes(value)) return;
    toggle(key, value, true);
    setOpenGroups((open) => new Set(open).add(key));
  };

  const clearAll = () => {
    setQuery("");
    setFilters(emptyFilters);
  };

  const setGroupOpen = (key: FilterKey, open: boolean) =>
    setOpenGroups((current) => {
      if (current.has(key) === open) return current;
      const next = new Set(current);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });

  const pageLink = () =>
    `${window.location.origin}${window.location.pathname}${window.location.search}`;

  return (
    <div className={styles.layout}>
      <aside className={styles.rail} aria-label="Find updates">
        <header className={styles.railHeader}>
          {/* The shell header holds the page h1. */}
          <h2 className={styles.title}>Release notes</h2>
          <p className={styles.intro}>
            New features and improvements across Fabric.
          </p>
        </header>

        <div className={styles.railSticky}>
          <div className={styles.search}>
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(PAGE_SIZE);
                showTopOfFeed();
              }}
              placeholder="Search updates"
              aria-label="Search updates"
            />
            {query ? (
              <button
                type="button"
                className={styles.searchClear}
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className={styles.filterHead}>
            <h2>Filter{activeCount ? ` (${activeCount})` : ""}</h2>
            {activeCount ? (
              <button
                type="button"
                className={styles.resetButton}
                onClick={() => setFilters(emptyFilters)}
              >
                Reset
              </button>
            ) : null}
          </div>

          <div className={styles.filterGroups}>
            <FilterGroup
              label="Type"
              selected={filters.type.length}
              open={openGroups.has("type")}
              onToggle={(open) => setGroupOpen("type", open)}
            >
              {typeOptions.map((option) => (
                <FilterOption
                  key={option.id}
                  label={option.label}
                  checked={filters.type.includes(option.id)}
                  onChange={(on) => toggle("type", option.id, on)}
                />
              ))}
            </FilterGroup>
            <FilterGroup
              label="Area"
              selected={filters.area.length}
              open={openGroups.has("area")}
              onToggle={(open) => setGroupOpen("area", open)}
            >
              {releaseNoteAreas.map((option) => (
                <FilterOption
                  key={option.id}
                  label={option.label}
                  checked={filters.area.includes(option.id)}
                  onChange={(on) => toggle("area", option.id, on)}
                />
              ))}
            </FilterGroup>
            <FilterGroup
              label="Month"
              selected={filters.month.length}
              open={openGroups.has("month")}
              onToggle={(open) => setGroupOpen("month", open)}
            >
              {months.map((option) => (
                <FilterOption
                  key={option.id}
                  label={option.label}
                  checked={filters.month.includes(option.id)}
                  onChange={(on) => toggle("month", option.id, on)}
                />
              ))}
            </FilterGroup>
          </div>

          <div className={styles.railFooter}>
            <button
              type="button"
              className={styles.copyPageLink}
              onClick={() => copy("page", pageLink())}
            >
              {copied === "page" ? (
                <Check aria-hidden="true" />
              ) : (
                <Link2 aria-hidden="true" />
              )}
              {copied === "page" ? "Link copied" : "Copy link"}
            </button>
          </div>
        </div>
      </aside>

      <section
        ref={feedRef}
        className={styles.feed}
        aria-label="Updates"
      >
        <p className={styles.srOnly} aria-live="polite">
          {activeCount || trimmedQuery
            ? `${filtered.length} ${filtered.length === 1 ? "update" : "updates"} found`
            : ""}
        </p>

        {groups.length === 0 ? (
          <div className={styles.empty}>
            <SearchX aria-hidden="true" />
            <h2>No updates match</h2>
            <p>Try another search or clear some of your filters.</p>
            <Button variant="outline" size="sm" onClick={clearAll}>
              Clear all filters
            </Button>
          </div>
        ) : (
          <div className={styles.timeline}>
            {groups.map((group) => (
              <section
                key={group.month.id}
                id={group.month.id}
                className={styles.month}
                aria-label={group.month.label}
              >
                <div className={styles.monthDate}>
                  <i aria-hidden="true" />
                  <time dateTime={group.dateTime}>{group.dateLabel}</time>
                </div>
                <div className={styles.entries}>
                  {group.entries.map((entry) => (
                    <article
                      key={entry.id}
                      id={entry.id}
                      className={styles.entry}
                    >
                      <div className={styles.entryBody}>
                        <div className={styles.entryTitleRow}>
                          <h3 className={styles.entryTitle}>{entry.title}</h3>
                          <button
                            type="button"
                            className={styles.entryLink}
                            onClick={() =>
                              copy(
                                entry.id,
                                `${window.location.origin}${window.location.pathname}#${entry.id}`,
                              )
                            }
                            aria-label={
                              copied === entry.id
                                ? "Link copied"
                                : `Copy link to ${entry.title}`
                            }
                            data-copied={copied === entry.id ? "true" : undefined}
                          >
                            {copied === entry.id ? (
                              <Check aria-hidden="true" />
                            ) : (
                              <Link2 aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        <p className={styles.entryDescription}>
                          {entry.description}
                        </p>
                        {entry.image && <EntryImage image={entry.image} />}
                        <ul className={styles.tags} aria-label="Tags">
                          <li>
                            <button
                              type="button"
                              className={styles.tag}
                              data-kind="type"
                              onClick={() => showOnly("type", entry.type)}
                              title={`Show ${typeLabel[entry.type].toLowerCase()}s`}
                            >
                              {typeLabel[entry.type]}
                            </button>
                          </li>
                          {entry.areas.map((area) => (
                            <li key={area}>
                              <button
                                type="button"
                                className={styles.tag}
                                onClick={() => showOnly("area", area)}
                                title={`Show ${areaLabel[area]} updates`}
                              >
                                {areaLabel[area]}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {filtered.length > visible.length ? (
          <div className={styles.more}>
            <Button
              variant="outline"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            >
              View more
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/**
 * A feature crop, light or dark to match the app's theme (the root's `dark`
 * class, so a theme chosen by hand wins over the device). The files are 2x
 * captures served as they are, shown no wider than their natural size; the
 * hidden one is display: none, so a lazy image is never fetched.
 */
function EntryImage({ image }: { image: ReleaseNoteImage }) {
  const shown = (data: StaticImageData, className: string) => (
    <Image
      src={data}
      alt={image.alt}
      width={Math.round(data.width / 2)}
      height={Math.round(data.height / 2)}
      unoptimized
      className={className}
    />
  );
  return (
    <figure className={styles.figure}>
      {shown(image.light, styles.imageLight)}
      {shown(image.dark, styles.imageDark)}
    </figure>
  );
}

/** Reads filters from the URL. Render inside a Suspense boundary. */
export function ReleaseNotesFeedFromUrl(props: {
  entries: ReleaseNoteEntry[];
  months: ReleaseNoteMonth[];
}) {
  const params = useSearchParams();
  return <ReleaseNotesFeed {...props} params={params} />;
}
