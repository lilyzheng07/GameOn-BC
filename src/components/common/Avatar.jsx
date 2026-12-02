// Initials in a coloured circle; the colour is derived from the name so it stays stable.
const PALETTE = ["#8a1c2b", "#b5832a", "#2f6f6a", "#3d5a99", "#7a4e9c", "#a5522f", "#4f7a32", "#99405f"];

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
      style={{ width: size, height: size, fontSize: size * 0.38, background: colourFor(name) }}
    >
      {initials}
    </span>
  );
}

export function AvatarStack({ names, max = 5, size = 28 }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map(n => <Avatar key={n} name={n} size={size} />)}
      {extra > 0 && <span className="avatar avatar-more" style={{ width: size, height: size, fontSize: size * 0.36 }}>+{extra}</span>}
    </span>
  );
}
