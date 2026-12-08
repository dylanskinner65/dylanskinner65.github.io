import {
	LatentExplorer,
	useLatentLayout,
} from "../components/latent/LatentExplorer";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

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
			<header className="space-y-2">
				<p className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
					latent space
				</p>
				<h1 className="font-serif text-4xl italic tracking-tight text-foreground sm:text-5xl">
					Everything I've written, by meaning
				</h1>
				<p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
					Every dot is a section of something I wrote
					{layout &&
						` (${layout.chunks.length} sections from ${layout.docs.length} posts, projects and talks)`}
					. Each was embedded with bge-base and placed in 3D by t-SNE, so nearby
					dots are about similar things; lines join each section to its closest
					neighbours. Search runs entirely in your browser.
				</p>
			</header>
			<LatentExplorer
				zoom
				className="h-[min(70vh,640px)] min-h-[380px] w-full overflow-hidden rounded-xl border bg-card"
			/>
		</div>
	);
}
