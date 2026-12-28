import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MainLayout } from "@/app/layout/main-layout";
import { ReadingPosition } from "@/app/reading-position";

// Every route is its own chunk. Each module exports a named component, so
// lazy() needs it re-exported as the default.
const Home = lazy(() =>
	import("@/app/routes/home/home").then((m) => ({ default: m.Home })),
);
const Blog = lazy(() =>
	import("@/app/routes/blog").then((m) => ({ default: m.Blog })),
);
const BlogPost = lazy(() =>
	import("@/app/routes/blog-post").then((m) => ({ default: m.BlogPost })),
);
const Projects = lazy(() =>
	import("@/app/routes/projects").then((m) => ({ default: m.Projects })),
);
const Project = lazy(() =>
	import("@/app/routes/project").then((m) => ({ default: m.Project })),
);
const Talks = lazy(() =>
	import("@/app/routes/talks").then((m) => ({ default: m.Talks })),
);
const Talk = lazy(() =>
	import("@/app/routes/talk").then((m) => ({ default: m.Talk })),
);
const LiveNhl = lazy(() =>
	import("@/app/routes/live-nhl").then((m) => ({ default: m.LiveNhl })),
);
const NhlPerformance = lazy(() =>
	import("@/app/routes/nhl-performance").then((m) => ({
		default: m.NhlPerformance,
	})),
);
const LatentLab = lazy(() =>
	import("@/app/routes/latent-lab").then((m) => ({ default: m.LatentLab })),
);
const Search = lazy(() =>
	import("@/app/routes/search").then((m) => ({ default: m.Search })),
);
const NotFound = lazy(() =>
	import("@/app/routes/not-found").then((m) => ({ default: m.NotFound })),
);
// Vite replaces DEV with false in a build, which drops the import and its chunk.
const VisualizationShowcase = import.meta.env.DEV
	? lazy(() =>
			import("@/app/routes/dev/visualization").then((m) => ({
				default: m.VisualizationShowcase,
			})),
		)
	: null;

export function AppRouter() {
	return (
		<BrowserRouter>
			<ReadingPosition />
			<Routes>
				<Route path="/" element={<MainLayout />}>
					<Route index element={<Home />} />
					<Route path="blog" element={<Blog />} />
					<Route path="blog/:slug" element={<BlogPost />} />
					<Route path="projects" element={<Projects />} />
					<Route path="projects/:slug" element={<Project />} />
					<Route path="talks" element={<Talks />} />
					<Route path="talks/:slug" element={<Talk />} />
					<Route path="live-nhl" element={<LiveNhl />} />
					<Route path="live-nhl/performance" element={<NhlPerformance />} />
					<Route path="live-nhl/:date" element={<LiveNhl />} />
					<Route path="live-nhl/game/:gameId/:slug?" element={<LiveNhl />} />
					<Route path="search" element={<Search />} />
					<Route path="lab/latent" element={<LatentLab />} />
					{VisualizationShowcase && (
						<Route
							path="dev/visualization"
							element={<VisualizationShowcase />}
						/>
					)}
					<Route path="*" element={<NotFound />} />
				</Route>
			</Routes>
		</BrowserRouter>
	);
}
