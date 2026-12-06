// Builds an .ics calendar file for a game, so a joined game can go straight
// into Google Calendar, Apple Calendar or Outlook.
// Format: RFC 5545. Times are written in UTC (the trailing Z), so every
// calendar app converts them to the user's own time zone.

const icsDate = ts => new Date(ts).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Commas, semicolons and backslashes are special in .ics text fields
const escapeText = text => text.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");

export function buildIcs(game, { sport, place, host }) {
  const end = game.startsAt + game.durationMins * 60000;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GameOn @ BC//EN",
    "BEGIN:VEVENT",
    `UID:${game.id}@gameon-bc`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(game.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escapeText(`${sport.name}: ${game.title}`)}`,
    `LOCATION:${escapeText(`${place.name}, ${place.spot}, Boston College`)}`,
    `DESCRIPTION:${escapeText(`Hosted by ${host.name}. ${game.vibeNote}`)}`,
    // Reminder one hour before, matching the app's promise
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`${sport.name} starts in 1 hour`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n"); // the spec requires CRLF line endings
}

export function downloadIcs(game, details) {
  const blob = new Blob([buildIcs(game, details)], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${game.title.replace(/[^\w]+/g, "-").toLowerCase()}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
