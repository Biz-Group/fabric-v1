import { Suspense } from "react";
import {
  monthlyReleaseNotes,
  type ReleaseNoteItem,
} from "@/features/release-notes/release-notes-data";
import {
  ReleaseNotesFeed,
  ReleaseNotesFeedFromUrl,
  type ReleaseNoteEntry,
  type ReleaseNoteMonth,
  type ReleaseNoteType,
} from "@/features/release-notes/release-notes-feed";
import { releaseNoteImages } from "@/features/release-notes/release-notes-images";
import styles from "@/features/release-notes/release-notes.module.css";

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// One timeline entry per item, newest month first, new features before
// enhancements. The month headline and summary stay in the data but are not
// shown on the page.
const entries: ReleaseNoteEntry[] = monthlyReleaseNotes.flatMap((release) => {
  const toEntry =
    (type: ReleaseNoteType) =>
    (item: ReleaseNoteItem): ReleaseNoteEntry => ({
      id: `${release.id}--${slugify(item.title)}`,
      monthId: release.id,
      monthLabel: `${release.month} ${release.year}`,
      dateLabel: `${release.shortMonth} ${release.year}`,
      dateTime: `${release.year}-${release.monthNumber}`,
      type,
      areas: item.areas,
      image: item.image ? releaseNoteImages[item.image] : undefined,
      title: item.title,
      description: item.description,
    });
  return [
    ...release.newFeatures.map(toEntry("feature")),
    ...release.enhancements.map(toEntry("enhancement")),
  ];
});

const months: ReleaseNoteMonth[] = monthlyReleaseNotes.map((release) => ({
  id: release.id,
  label: `${release.month} ${release.year}`,
}));

export function ReleaseNotes() {
  return (
    <div className={styles.page}>
      <Suspense
        fallback={
          <ReleaseNotesFeed entries={entries} months={months} params={null} />
        }
      >
        <ReleaseNotesFeedFromUrl entries={entries} months={months} />
      </Suspense>
    </div>
  );
}
