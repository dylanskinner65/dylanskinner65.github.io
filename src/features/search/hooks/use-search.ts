import { useQuery } from "@tanstack/react-query";
import {
	loadAllPostsWithContent,
	loadAllProjectsWithContent,
	loadAllTalksWithContent,
} from "@/lib/content";

async function loadKeywordIndex() {
	const [{ buildKeywordIndex }, posts, projects, talks] = await Promise.all([
		import("@/features/search/utils/keywords"),
		loadAllPostsWithContent(),
		loadAllProjectsWithContent(),
		loadAllTalksWithContent(),
	]);
	return buildKeywordIndex([
		...posts.map((post) => ({ ...post, kind: "blog" as const })),
		...projects.map((project) => ({ ...project, kind: "projects" as const })),
		...talks.map((talk) => ({ ...talk, kind: "talks" as const })),
	]);
}

export function useKeywordIndex(enabled: boolean) {
	return useQuery({
		queryKey: ["keyword-index"],
		queryFn: loadKeywordIndex,
		enabled,
		staleTime: Infinity,
		retry: false,
	});
}
