/** The GitHub release date of a changelog version, shown beside its heading and in the table of contents. */
export function ReleaseDate({ date }) {
  return (
    <time className="release-date" dateTime={date}>
      {date}
    </time>
  );
}
