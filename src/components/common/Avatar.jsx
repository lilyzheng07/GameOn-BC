// Initials in a circle. A small set of muted tones, picked from the name so a
// person keeps the same colour everywhere without the page turning into confetti.
const PALETTE = ["#5b6b73", "#7a5c4f", "#4f6a5a", "#5d5a7a", "#7a1f2b", "#6b6253"];

function colourFor(name) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return PALETTE[hash % PALETTE.length];
}

export default function Avatar({ name, size = 36 }) {
  const initials = name.split(" ").map(part => part[0]).slice(0, 2).join("");
  return (
    <span
      className="avatar"
      title={name}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.4, background: colourFor(name) }}
    >
      {initials}
    </span>
  );
}
