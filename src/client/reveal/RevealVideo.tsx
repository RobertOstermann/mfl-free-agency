import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Download, Maximize, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/client/components/shadcn/ui/button";
import { drawReveal, HEIGHT, WIDTH } from "@/client/reveal/drawReveal";
import { canRecord, recordReveal } from "@/client/reveal/recordReveal";
import { getRevealLength } from "@/client/reveal/timeline";
import { useAnnouncements } from "@/client/reveal/useAnnouncements";
import { useRevealData } from "@/client/reveal/useRevealData";
import { useSoundtrack } from "@/client/reveal/useSoundtrack";

type RevealVideoProps = {
  /** When it starts, by this browser's clock */
  startsAt: number;
  /** Whether it has played to the end */
  isOver: boolean;
  onReplay: () => void;
};

/** Plays the reveal, in step with everyone else who is watching. */
export function RevealVideo({ startsAt, isOver, onReplay }: RevealVideoProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [recorded, setRecorded] = useState<number | null>(null);
  const recordingRef = useRef<AbortController>(null);

  const { data } = useRevealData();
  const announcements = useAnnouncements();
  const sound = useSoundtrack(data?.players.length, announcements);

  const updateSound = useEffectEvent((time: number) => sound.update(time));
  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context || !data) return undefined;
    const length = getRevealLength(data.players.length);
    let request = 0;
    const draw = () => {
      const time = Date.now() - startsAt;
      updateSound(time);
      drawReveal(context, Math.min(Math.max(time, 0), length - 1), data);
      if (time < length) request = requestAnimationFrame(draw);
    };
    draw();

    return () => cancelAnimationFrame(request);
  }, [data, startsAt]);

  useEffect(() => () => recordingRef.current?.abort(), []);

  const save = async () => {
    if (!data) return;
    recordingRef.current = new AbortController();
    setRecorded(0);
    try {
      const video = await recordReveal(
        data,
        announcements,
        setRecorded,
        recordingRef.current.signal,
      );
      if (!video) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(video.blob);
      link.download = video.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The video wasn't saved",
      );
    } finally {
      setRecorded(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={frameRef}
        className="flex items-center justify-center overflow-hidden rounded-lg border bg-black"
      >
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="aspect-video max-h-full w-full"
          role="img"
          aria-label="The free agency order, revealed one player at a time"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={!data} onClick={sound.toggle}>
          {sound.isPlaying ? <Volume2 /> : <VolumeX />}
          {sound.isPlaying ? "Sound on" : "Turn on sound"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void frameRef.current?.requestFullscreen()}
        >
          <Maximize />
          Full screen
        </Button>
        {isOver && (
          <>
            <Button variant="secondary" onClick={onReplay}>
              <RotateCcw />
              Watch again
            </Button>
            {canRecord() && (
              <Button
                variant="secondary"
                disabled={recorded !== null || !data}
                onClick={() => void save()}
              >
                <Download />
                {recorded === null
                  ? "Save video"
                  : `Recording ${Math.round(recorded * 100)}%. Keep this tab open`}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
