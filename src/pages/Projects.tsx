import { useLayoutEffect } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/registry/page-header";
import { Pager, RowList } from "@/registry/row-list";
import { getAllProjects } from "../hooks/useContent";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const PER_PAGE = 6;

export function Projects() {
	useDocumentMeta({
		title: "Projects | Dylan Skinner",
		description:
			"A collection of Dylan Skinner's projects spanning agentic AI, machine learning, and 4D topology research.",
	});

	const location = useLocation();
	const [searchParams, setSearchParams] = useSearchParams();

	const projects = [...getAllProjects()].sort(
		(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
	);

	// Current page lives in the URL so the back link from a project returns here
	const page = Number.parseInt(searchParams.get("page") || "1", 10);
	const pages = Math.ceil(projects.length / PER_PAGE);

	// Scroll to the project we came back from, if any
	useLayoutEffect(() => {
		const hash = location.hash.replace("#", "");
		if (hash) {
			document
				.getElementById(hash)
				?.scrollIntoView({ behavior: "smooth", block: "center" });
		} else if (!searchParams.has("page")) {
			window.scrollTo(0, 0);
		}
	}, [location.hash, searchParams]);

	return (
		<div className="space-y-10">
			<PageHeader eyebrow={`${projects.length} projects`} title="Projects." />

			<RowList
				entries={projects
					.slice((page - 1) * PER_PAGE, page * PER_PAGE)
					.map((p) => ({
						key: p.slug,
						id: p.slug,
						to: `/projects/${p.slug}?fromPage=${page}`,
						title: p.title,
						description: p.summary ?? p.description,
						date: p.date.slice(0, 4),
						meta: p.category,
						result: p.result,
					}))}
			/>

			<Pager
				page={page}
				pages={pages}
				onPage={(p) => {
					setSearchParams({ page: p.toString() });
					window.scrollTo({ top: 0, behavior: "smooth" });
				}}
			/>
		</div>
	);
}
