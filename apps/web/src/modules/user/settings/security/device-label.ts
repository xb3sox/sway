/** User agents can be missing or spoofed. Return only a recognizable browser/device label, not a verified identity. */
export const getDeviceLabel = (agent?: string | null) => {
  if (!agent) return "";
  const browser = /Edg(?:A|iOS)?\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Firefox\/|FxiOS\//.test(agent)
        ? "Firefox"
        : /Chrome\/|CriOS\//.test(agent)
          ? "Chrome"
          : /Safari\//.test(agent) && /Version\//.test(agent)
            ? "Safari"
            : "";
  const device = /iPhone/.test(agent)
    ? "iPhone"
    : /iPad/.test(agent)
      ? "iPad"
      : /Android/.test(agent)
        ? "Android"
        : /Windows/.test(agent)
          ? "Windows"
          : /Macintosh|Mac OS X/.test(agent)
            ? "macOS"
            : /Linux/.test(agent)
              ? "Linux"
              : "";
  return [browser, device].filter(Boolean).join(" · ");
};
export const hasKnownAddress = (address?: string | null) =>
  !!address &&
  !/^(?:0+:)*0+$/.test(address) &&
  address !== "::" &&
  address !== "0.0.0.0";
