import { AlertTriangle } from "lucide-react";
import { type RefObject, useCallback } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { PlayEvent } from "@/features/nhl/types";
import { momentIndex } from "@/features/nhl/utils/replay";

/** Stands in for a play the address asks for and the feed doesn't have. */
export function MissingPlay({
	checking,
	stale,
	isGameLive,
	plays,
	onSelectPlay,
	onTimeline,
	returnFocus,
	fallbackFocus,
}: {
	/** The first check for this play is still running. */
	checking: boolean;
	/** The last update failed, so the feed on screen may be behind. */
	stale: boolean;
	isGameLive: boolean;
	plays: PlayEvent[];
	onSelectPlay: (index: number) => void;
	onTimeline: () => void;
	returnFocus: RefObject<HTMLFieldSetElement | null>;
	/** Takes the focus while a feed without plays has the views turned off. */
	fallbackFocus: RefObject<HTMLElement | null>;
}) {
	// Either choice, or the play arriving, removes the focused button. Focus
	// anywhere else on the page stays where it is.
	const focusRef = useCallback(
		(notice: HTMLDivElement | null) => {
			if (!notice) return;
			return () => {
				if (!notice.contains(document.activeElement)) return;
				const view = returnFocus.current?.querySelector<HTMLElement>(
					'[aria-pressed="true"]:enabled',
				);
				if (view) view.focus({ preventScroll: true });
				// This one can be below the screen, so let it scroll into view.
				else fallbackFocus.current?.focus();
			};
		},
		[returnFocus, fallbackFocus],
	);
	const first = momentIndex(plays, null, "replay");
	return (
		<Alert ref={focusRef} role={checking ? "status" : "alert"} className="mb-4">
			<AlertTriangle />
			<AlertDescription>
				<p>
					{checking
						? "Looking for this play…"
						: stale
							? "This play isn’t in the last available game data."
							: isGameLive
								? "This play isn’t in the game feed. It will open here if it arrives."
								: "This play isn’t in the game feed. The link may be wrong, or the play may have been removed."}
				</p>
				<div className="flex flex-wrap gap-2">
					{first !== null && (
						<Button
							size="sm"
							className="min-h-11"
							variant="outline"
							onClick={() => onSelectPlay(first)}
						>
							{plays[first].event_type === "GOAL" ? "First goal" : "First play"}
						</Button>
					)}
					<Button
						size="sm"
						className="min-h-11"
						variant="outline"
						onClick={onTimeline}
					>
						Full timeline
					</Button>
				</div>
			</AlertDescription>
		</Alert>
	);
}
