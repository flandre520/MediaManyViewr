export interface MediaInfo {
  path: string;
  name: string;
  size: number;
  kind: "image" | "video";
  animated: boolean;
}

export type SortMode = "name" | "nameDesc" | "size" | "sizeDesc" | "newest";

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function mediaBadgeLabel({ name, kind, animated }: MediaInfo): string {
  if (kind === "video") return "视频";
  if (!animated) return "";
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "gif") return "GIF";
  if (ext === "webp") return "WEBP";
  if (ext === "png") return "APNG";
  return "动图";
}
