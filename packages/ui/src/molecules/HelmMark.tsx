// The logo, the helm of design/dashboard/brand/ (D140): a wheel around a robot's face, as
// public/favicon.svg draws it, in one colour. The face is one path whose eyes are holes (even-odd), so
// the mark sits on any background with no mask and no colour of its own.
export const HelmMark = () => (
  <svg className="size-6" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="3" />
    <path
      d="M27 16H30.5M23.8 23.8L26.25 26.25M16 27V30.5M8.2 23.8L5.75 26.25M5 16H1.5M8.2 8.2L5.75 5.75M16 5V1.5M23.8 8.2L26.25 5.75"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M13 11.5H19A3 3 0 0 1 22 14.5V17.5A3 3 0 0 1 19 20.5H13A3 3 0 0 1 10 17.5V14.5A3 3 0 0 1 13 11.5ZM13.6 14H14.2A0.7 0.7 0 0 1 14.9 14.7V17.3A0.7 0.7 0 0 1 14.2 18H13.6A0.7 0.7 0 0 1 12.9 17.3V14.7A0.7 0.7 0 0 1 13.6 14ZM17.8 14H18.4A0.7 0.7 0 0 1 19.1 14.7V17.3A0.7 0.7 0 0 1 18.4 18H17.8A0.7 0.7 0 0 1 17.1 17.3V14.7A0.7 0.7 0 0 1 17.8 14Z"
      fill="currentColor"
      fillRule="evenodd"
    />
  </svg>
);
