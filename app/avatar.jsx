import { validPhoto } from "./profile-data";
export function Avatar({ value }) {
  if (validPhoto(value)) return <img className="portrait" src={value} alt="" />;
  const star = value === "star",
    flower = value === "flower",
    cloud = value === "cloud";
  return (
    <svg className="portrait" viewBox="0 0 120 120" aria-hidden="true">
      <circle
        cx="60"
        cy="60"
        r="60"
        fill={
          star ? "#e7e0ff" : flower ? "#ffebc4" : cloud ? "#c2e0fa" : "#ffdfd4"
        }
      />
      <g
        fill={
          star ? "#8f78ec" : flower ? "#ffb63c" : cloud ? "#fff" : "#fa5c46"
        }
      >
        {cloud ? (
          <path d="M25 92C-2 80 10 52 28 51C21 30 55 12 68 35C88 20 103 43 96 53C124 57 112 94 94 93Z" />
        ) : star ? (
          <path d="M61 7 73 38 107 24 88 55 114 75 80 78 79 112 55 89 29 109 33 76 5 64 34 48 22 17 51 35Z" />
        ) : (
          <g className="petals">
            {Array.from({ length: flower ? 9 : 18 }, (_, i) => (
              <rect
                key={i}
                x={flower ? 44 : 54}
                y="9"
                width={flower ? 32 : 12}
                height="48"
                rx={flower ? 16 : 6}
                transform={"rotate(" + i * (flower ? 40 : 20) + " 60 60)"}
              />
            ))}
          </g>
        )}
        {!star && !cloud && <circle cx="60" cy="60" r="37" />}
      </g>
      <g
        transform={cloud ? "translate(0 5)" : "rotate(-8 60 60)"}
        fill="#201e22"
      >
        <g className="portrait-eyes">
          <ellipse cx="46" cy="55" rx="4" ry="8" />
          <ellipse cx="71" cy="55" rx="4" ry="8" />
        </g>
        <path
          d="M44 70Q58 87 75 68"
          stroke="currentColor"
          style={{ color: "#201e22" }}
          fill="none"
          strokeLinecap="round"
          strokeWidth="4"
        />
      </g>
    </svg>
  );
}
