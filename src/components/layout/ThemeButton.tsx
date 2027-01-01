"use client";

import { useState } from "react";

export function ThemeButton({ initialLight }: { initialLight: boolean }) {
  const [light, setLight] = useState(initialLight);
  return <button type="button" className="btn btn-secondary size-11 rounded-full p-0 text-xl"
    aria-label={light ? "Zapnout tmavý vzhled" : "Zapnout světlý vzhled"}
    onClick={() => {
      const theme = light ? "dark" : "light";
      document.documentElement.dataset.theme = theme;
      document.cookie = `appearance=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
      setLight(!light);
    }}>{light ? "☾" : "☼"}</button>;
}
