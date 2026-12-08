import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export function NotFound() {
	useDocumentMeta({
		title: "Page not found | Dylan Skinner",
		description: "This page doesn't exist.",
	});
	return (
		<Empty className="py-16">
			<EmptyHeader>
				<p className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
					404
				</p>
				<EmptyTitle className="font-serif text-4xl font-normal italic sm:text-5xl">
					Nothing lives here
				</EmptyTitle>
				<EmptyDescription>
					The page you asked for doesn't exist, or it moved. Try the blog, the
					projects, or press{" "}
					<KbdGroup>
						<Kbd>Ctrl</Kbd>
						<Kbd>K</Kbd>
					</KbdGroup>{" "}
					to search.
				</EmptyDescription>
			</EmptyHeader>
			<EmptyContent className="flex-row justify-center">
				<Button asChild>
					<Link to="/blog">Blog</Link>
				</Button>
				<Button asChild variant="outline">
					<Link to="/projects">Projects</Link>
				</Button>
			</EmptyContent>
		</Empty>
	);
}
