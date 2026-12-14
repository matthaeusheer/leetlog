import { useEffect, useState } from "react";

/** "⌘" on Apple platforms, else "Ctrl". Set after mount only: the server cannot know the platform. */
export function useModKey(): "⌘" | "Ctrl" {
  const [key, setKey] = useState<"⌘" | "Ctrl">("Ctrl");
  useEffect(() => {
    if (/mac|iphone|ipad/i.test(navigator.platform)) setKey("⌘");
  }, []);
  return key;
}
