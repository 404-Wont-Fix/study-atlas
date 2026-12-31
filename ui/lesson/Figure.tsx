import { useEffect, useState } from "react";

export type ArtItem = { svg: string; rev: number };
export type ArtMap = Record<string, ArtItem>;

export function Art({
  asset,
  art,
  fallback,
}: {
  asset: string;
  art: ArtMap;
  fallback?: string;
}) {
  const item = art[asset];
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [asset, item?.rev]);
  if (!item || broken)
    return <span className="lx-bigword">{fallback || asset}</span>;
  return (
    <img
      key={asset + ":" + item.rev}
      alt=""
      decoding="async"
      src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(item.svg)}
      onError={() => setBroken(true)}
    />
  );
}
