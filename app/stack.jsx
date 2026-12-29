// Isometric sheets spread apart as available energy increases.
export default function Stack({ level = 50 }) {
  return (
    <div className="sculpture" aria-hidden="true">
      <svg viewBox="0 0 340 258" fill="none">
        <defs>
          <linearGradient id="top" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#ffb098" />
            <stop offset=".48" stopColor="#ff6951" />
            <stop offset="1" stopColor="#f43625" />
          </linearGradient>
          <linearGradient id="rim">
            <stop stopColor="#f75941" />
            <stop offset=".28" stopColor="#ffa288" />
            <stop offset=".64" stopColor="#d5331c" />
            <stop offset="1" stopColor="#a32114" />
          </linearGradient>
          <linearGradient id="paper" x2=".95" y2=".35">
            <stop stopColor="#ffb097" />
            <stop offset=".3" stopColor="#ff7251" />
            <stop offset=".74" stopColor="#f14225" />
            <stop offset="1" stopColor="#ff9476" />
          </linearGradient>
          <radialGradient id="shade">
            <stop stopColor="#9b2111" stopOpacity=".45" />
            <stop offset="1" stopColor="#e14322" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fall">
            <stop stopColor="#631708" stopOpacity=".55" />
            <stop offset=".95" stopColor="#711001" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="166" cy="210" rx="137" ry="33" fill="url(#shade)" />
        <g className="drift">
          {Array.from({ length: 10 }, (_, i) => (
            <g
              key={i}
              style={{
                transform:
                  "translate(170px," +
                  (130 + (4.5 - i) * (4.3 + level * 0.061)) +
                  "px) scale(1,.525) rotate(" +
                  (41 + (i - 9) * (3 + level * 0.111)) +
                  "deg)",
              }}
            >
              <rect
                x="-89"
                y="-89"
                width="178"
                height="178"
                rx="25"
                fill="url(#rim)"
                transform="translate(4 4)"
              />
              <rect
                x="-89"
                y="-89"
                width="178"
                height="178"
                rx="25"
                stroke="#ffd8c1"
                strokeWidth="1.35"
                fill={i === 9 ? "url(#top)" : "url(#paper)"}
              />
              {i !== 9 ? (
                <rect
                  x="-89"
                  y="-89"
                  width="178"
                  height="178"
                  rx="25"
                  fill="url(#fall)"
                />
              ) : (
                <g transform="rotate(-41)">
                  <path
                    d="M-50 30 -21 -30M-14 30 15 -30M22 30 51 -30"
                    stroke="#a52619"
                    opacity=".38"
                    strokeWidth="16"
                    strokeLinecap="round"
                    transform="translate(0 5)"
                  />
                  <path
                    d="M-50 30 -21 -30M-14 30 15 -30M22 30 51 -30"
                    stroke="#fff9f0"
                    strokeWidth="16"
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
