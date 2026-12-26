export const fixtures = (
	<div>
		<p className="-mt-0.5 gap-3 pl-4.5 sm:px-6">on the scale</p>
		<p className="pb-[env(safe-area-inset-bottom)]">the phone's own margin</p>
		<p className="pb-[max(1rem,env(safe-area-inset-bottom))]">
			at least a step
		</p>
		<p className="pl-[2ch]">lines up with code</p>
		<p className="mt-[calc(100%-1rem)] pt-(--header)">depends on something</p>
		{/* Sizes and positions are not spacing. */}
		<p className="top-[3px] w-[420px] translate-y-[-1px] text-[clamp(1rem,2vw,2rem)]">
			a
		</p>
	</div>
);
