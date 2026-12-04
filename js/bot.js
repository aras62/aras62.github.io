// The little robot from the ICRA 2027 RRL workshop page, shared by the name heading and the research scenes.
// Drawn in a 120 x 124 box; its wheels sit on the bottom edge.
window.Bot = {
  markup({ arm = true } = {}) {
    return `
      <line x1="60" y1="27" x2="60" y2="10" stroke="#5e6b78" stroke-width="5" stroke-linecap="round"/>
      <circle cx="60" cy="9" r="8" fill="#cd2e3a"/>
      <circle cx="57" cy="6" r="2.5" fill="#fff" opacity=".8"/>
      ${arm ? `<g class="bot-arm"><path d="M60 84 L60 112" stroke="#f0b93a" stroke-width="7" stroke-linecap="round"/><path d="M52 118 Q60 106 68 118" fill="none" stroke="#f0b93a" stroke-width="6" stroke-linecap="round"/></g>` : ""}
      <rect x="12" y="84" width="96" height="30" rx="15" fill="#2c3440"/>
      <g class="bot-wheel"><circle cx="30" cy="99" r="11" fill="#566373"/><rect x="28" y="89" width="4" height="20" rx="2" fill="#2c3440"/></g>
      <g class="bot-wheel"><circle cx="60" cy="99" r="11" fill="#566373"/><rect x="58" y="89" width="4" height="20" rx="2" fill="#2c3440"/></g>
      <g class="bot-wheel"><circle cx="90" cy="99" r="11" fill="#566373"/><rect x="88" y="89" width="4" height="20" rx="2" fill="#2c3440"/></g>
      <rect x="44" y="76" width="32" height="12" rx="4" fill="#c9d1d6"/>
      <rect x="10" y="26" width="100" height="56" rx="24" fill="#fbf6ea"/>
      <rect x="10" y="26" width="100" height="56" rx="24" fill="none" stroke="#d9cfba" stroke-width="3"/>
      <rect x="21" y="35" width="78" height="38" rx="17" fill="#002f6c"/>
      <circle cx="31" cy="64" r="5" fill="#f4a0b5" opacity=".75"/>
      <circle cx="89" cy="64" r="5" fill="#f4a0b5" opacity=".75"/>
      <g class="bot-face face-normal"><g class="bot-gaze"><g class="bot-eyes"><circle cx="45" cy="52" r="7" fill="#f0b93a"/><circle cx="75" cy="52" r="7" fill="#f0b93a"/></g></g><path d="M54 62 Q60 67 66 62" fill="none" stroke="#f0b93a" stroke-width="3" stroke-linecap="round"/></g>
      <g class="bot-face face-look"><circle cx="41" cy="51" r="7" fill="#f0b93a"/><circle cx="71" cy="51" r="7" fill="#f0b93a"/><path d="M53 64 h12" stroke="#f0b93a" stroke-width="3" stroke-linecap="round"/></g>
      <g class="bot-face face-think"><circle cx="49" cy="47" r="7" fill="#f0b93a"/><circle cx="79" cy="47" r="4.5" fill="#f0b93a"/><path d="M52 64 q6 -5 12 0" fill="none" stroke="#f0b93a" stroke-width="3" stroke-linecap="round"/></g>
      <g class="bot-face face-happy"><path d="M37 54 q8 -11 16 0 M67 54 q8 -11 16 0" fill="none" stroke="#f0b93a" stroke-width="4.5" stroke-linecap="round"/><path d="M51 60 Q60 71 69 60" fill="#f0b93a"/></g>`;
  },
};
