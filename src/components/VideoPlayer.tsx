import { ExternalLink, VideoOff } from "lucide-react";
import { toYouTubeEmbed, type VideoProvider } from "@/lib/lms";

type Props = {
  provider: VideoProvider;
  videoUrl?: string | null;
  embedUrl?: string | null;
  title: string;
};

export function VideoPlayer({ provider, videoUrl, embedUrl, title }: Props) {
  const embed = embedUrl?.trim() || null;
  const direct = videoUrl?.trim() || null;

  const youtube = toYouTubeEmbed(embed ?? "") ?? toYouTubeEmbed(direct ?? "");
  if (youtube) {
    return (
      <iframe
        title={title}
        src={youtube}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-lg border bg-black"
      />
    );
  }

  if (provider === "mp4" && direct) {
    return (
      <video
        controls
        preload="metadata"
        className="aspect-video w-full rounded-lg border bg-black"
        src={direct}
      >
        <track kind="captions" />
      </video>
    );
  }

  if ((provider === "youtube" || provider === "vimeo" || provider === "embed") && (embed || direct)) {
    return (
      <iframe
        title={title}
        src={embed ?? direct ?? ""}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-lg border bg-black"
      />
    );
  }

  if (direct || embed) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-muted/40 p-6">
        <p className="text-sm text-muted-foreground">
          This lesson video is hosted externally. Open it in a new tab to watch.
        </p>
        <a
          href={(direct ?? embed)!}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <ExternalLink className="h-4 w-4" /> Open video
        </a>
      </div>
    );
  }

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border bg-muted/40 text-muted-foreground">
      <VideoOff className="h-8 w-8" />
      <p className="text-sm">No video has been added to this lesson yet.</p>
    </div>
  );
}
