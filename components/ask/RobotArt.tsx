/**
 * The Ask robot, drawn in the site's colours (deep violet, purple, magenta,
 * orange, mist). It holds up a banner that says what it is for.
 */
export function RobotArt() {
  return (
    <svg viewBox="0 0 150 190" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="robot-head" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7621B0" />
          <stop offset="0.55" stopColor="#3b0f58" />
          <stop offset="1" stopColor="#18011F" />
        </linearGradient>
        <linearGradient id="robot-torso" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a1a86" />
          <stop offset="1" stopColor="#18011F" />
        </linearGradient>
        <linearGradient id="robot-arm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7621B0" />
          <stop offset="1" stopColor="#2a0a3d" />
        </linearGradient>
        <linearGradient id="robot-banner" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#18011F" />
          <stop offset="0.45" stopColor="#5a0f66" />
          <stop offset="1" stopColor="#7621B0" />
        </linearGradient>
        <radialGradient id="robot-orb" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffd2a0" />
          <stop offset="0.5" stopColor="#BE4C00" />
          <stop offset="1" stopColor="#7a2f00" />
        </radialGradient>
        <linearGradient id="robot-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb070" />
          <stop offset="0.45" stopColor="#BE4C00" />
          <stop offset="1" stopColor="#B600A8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="robot-aura" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#B600A8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#B600A8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="75" cy="112" rx="72" ry="78" fill="url(#robot-aura)" />

      <g className="robot-body">
        {/* thruster flame */}
        <path
          className="robot-flame"
          d="M67 168 Q75 190 83 168 Z"
          fill="url(#robot-flame)"
        />
        <rect
          x="65"
          y="160"
          width="20"
          height="9"
          rx="3"
          fill="#2a0a3d"
          stroke="#B600A8"
          strokeWidth="1.2"
        />

        {/* the robot, centred under the banner */}
        <g transform="translate(15 56)">
          {/* torso */}
          <rect
            x="34"
            y="74"
            width="52"
            height="43"
            rx="19"
            fill="url(#robot-torso)"
            stroke="#B600A8"
            strokeWidth="1.6"
          />
          <rect
            x="46"
            y="86"
            width="28"
            height="19"
            rx="7"
            fill="#0C0C0C"
            stroke="rgba(215,226,234,0.25)"
          />
          <circle
            className="robot-chest"
            cx="60"
            cy="95.5"
            r="5"
            fill="#BE4C00"
          />
          <rect
            x="50"
            y="102"
            width="20"
            height="1.6"
            rx="0.8"
            fill="#B600A8"
            opacity="0.8"
          />
          <rect
            x="53"
            y="67"
            width="14"
            height="9"
            rx="3"
            fill="#3b0f58"
            stroke="#B600A8"
            strokeWidth="1"
          />

          {/* antenna */}
          <line
            x1="60"
            y1="19"
            x2="60"
            y2="8"
            stroke="#B600A8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            className="robot-orb"
            cx="60"
            cy="6"
            r="5.4"
            fill="url(#robot-orb)"
          />

          {/* head */}
          <rect
            x="24"
            y="18"
            width="72"
            height="52"
            rx="22"
            fill="url(#robot-head)"
            stroke="#B600A8"
            strokeWidth="1.8"
          />
          <circle cx="22" cy="44" r="6.5" fill="#B600A8" />
          <circle cx="98" cy="44" r="6.5" fill="#B600A8" />
          <rect
            x="32"
            y="26"
            width="56"
            height="34"
            rx="15"
            fill="#0C0C0C"
            stroke="rgba(215,226,234,0.28)"
          />
          <g className="robot-pupils">
            <ellipse
              className="robot-eye"
              cx="47"
              cy="41"
              rx="5.6"
              ry="7"
              fill="#D7E2EA"
            />
            <ellipse
              className="robot-eye"
              cx="73"
              cy="41"
              rx="5.6"
              ry="7"
              fill="#D7E2EA"
            />
          </g>
          <path
            d="M52 52 Q60 57.5 68 52"
            fill="none"
            stroke="#B600A8"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M38 31 Q46 27 54 29"
            fill="none"
            stroke="rgba(215,226,234,0.35)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* both arms are raised and hold the banner by its lower corners */}
        <g strokeLinecap="round" fill="none">
          <path d="M55 138 Q30 120 24 52" stroke="#B600A8" strokeWidth="13" />
          <path
            d="M55 138 Q30 120 24 52"
            stroke="url(#robot-arm)"
            strokeWidth="10"
          />
          <path d="M95 138 Q120 120 126 52" stroke="#B600A8" strokeWidth="13" />
          <path
            d="M95 138 Q120 120 126 52"
            stroke="url(#robot-arm)"
            strokeWidth="10"
          />
        </g>
        <circle cx="24" cy="50" r="6.2" fill="#D7E2EA" />
        <circle cx="126" cy="50" r="6.2" fill="#D7E2EA" />

        {/* the banner */}
        <rect
          x="6"
          y="6"
          width="138"
          height="42"
          rx="9"
          fill="url(#robot-banner)"
          stroke="#B600A8"
          strokeWidth="2"
        />
        <rect
          x="11"
          y="11"
          width="128"
          height="32"
          rx="6"
          fill="none"
          stroke="rgba(215,226,234,0.28)"
          strokeWidth="1"
        />
        <text
          x="75"
          y="33"
          textAnchor="middle"
          fill="#D7E2EA"
          fontSize="18"
          fontWeight="700"
          letterSpacing="1.5"
          style={{ fontFamily: "inherit" }}
        >
          ASK MY AI
        </text>
      </g>
    </svg>
  );
}
