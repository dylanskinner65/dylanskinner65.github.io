import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function AnimatedImage({ src, alt }: { src: string; alt: string }) {
	const image = useRef<HTMLImageElement>(null);
	const frame = useRef<HTMLCanvasElement>(null);
	const [paused, setPaused] = useState(false);
	const [ready, setReady] = useState(false);
	function pause() {
		const target = frame.current,
			source = image.current;
		if (!target || !source?.naturalWidth) return;
		const ctx = target.getContext("2d");
		if (!ctx) return;
		target.width = source.naturalWidth;
		target.height = source.naturalHeight;
		ctx.drawImage(source, 0, 0);
		setPaused(true);
	}
	return (
		<div className="mx-auto max-w-md text-center">
			<img
				ref={image}
				src={src}
				alt={alt}
				width={600}
				height={600}
				hidden={paused}
				className="w-full rounded-md"
				onLoad={() => {
					setReady(true);
					if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
						pause();
				}}
			/>
			<canvas
				ref={frame}
				hidden={!paused}
				role="img"
				aria-label={alt}
				className="w-full rounded-md"
			/>
			<Button
				type="button"
				variant="link"
				className="h-11"
				disabled={!ready}
				onClick={() => (paused ? setPaused(false) : pause())}
			>
				{paused ? "Play animation" : "Show still image"}
			</Button>
		</div>
	);
}
