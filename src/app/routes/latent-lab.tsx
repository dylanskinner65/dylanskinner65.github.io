import {
	LatentExplorer,
	useLatentLayout,
} from "@/features/latent/components/latent-explorer";
import { useDocumentMeta } from "@/hooks/use-document-meta";

/**
 * The latent-space map on its own page, with zoom: every section of every
 * post, project and talk, laid out in 3D by t-SNE over its embedding.
 */
export function LatentLab() {
	useDocumentMeta({
		title: "Latent space | Dylan Skinner",
		description:
			"Every section of everything Dylan Skinner has written, embedded and laid out in 3D. Search it by meaning.",
	});
	const { layout } = useLatentLayout();

	return (
		<div className="space-y-6">
			<header className="space-y-3">
				<h1 className="font-serif text-4xl italic tracking-tight text-balance sm:text-5xl">
					Everything I've written, by meaning
				</h1>
				<p className="max-w-[64ch] text-base text-muted-foreground sm:text-xl">
					Each dot is a section of a post, project or talk. Sections about
					similar things sit close together, so you can see what I keep coming
					back to and what connects to what.
				</p>
			</header>
			<LatentExplorer zoom panel />
			<p className="max-w-[64ch] text-sm text-muted-foreground">
				How it was made: each of the{" "}
				{layout ? (
					<span className="font-mono">{layout.chunks.length}</span>
				) : (
					"267"
				)}{" "}
				sections was embedded with bge-base, and t-SNE placed them in 3D; lines
				join each section to its nearest neighbours. Search uses a small static
				model that runs entirely in your browser.
			</p>
		</div>
	);
}
