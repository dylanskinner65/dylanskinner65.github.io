import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MainLayout } from "./components/MainLayout";
import { TooltipProvider } from "./components/ui/tooltip";
import { ThemeProvider } from "./hooks/ThemeContext";

const Home = lazy(() =>
	import("./pages/Home").then((m) => ({ default: m.Home })),
);
const Blog = lazy(() =>
	import("./pages/Blog").then((m) => ({ default: m.Blog })),
);
const DynamicPost = lazy(() =>
	import("./pages/DynamicPost").then((m) => ({ default: m.DynamicPost })),
);
const Projects = lazy(() =>
	import("./pages/Projects").then((m) => ({ default: m.Projects })),
);
const DynamicProject = lazy(() =>
	import("./pages/DynamicProject").then((m) => ({ default: m.DynamicProject })),
);
const Talks = lazy(() =>
	import("./pages/Talks").then((m) => ({ default: m.Talks })),
);
const DynamicTalk = lazy(() =>
	import("./pages/DynamicTalk").then((m) => ({ default: m.DynamicTalk })),
);
const NhlPredictor = lazy(() =>
	import("./pages/NhlPredictor").then((m) => ({ default: m.NhlPredictor })),
);
const LatentLab = lazy(() =>
	import("./pages/LatentLab").then((m) => ({ default: m.LatentLab })),
);
const NotFound = lazy(() =>
	import("./pages/NotFound").then((m) => ({ default: m.NotFound })),
);
const Search = lazy(() =>
	import("./pages/Search").then((m) => ({ default: m.Search })),
);

function App() {
	return (
		<ThemeProvider>
			<TooltipProvider delayDuration={200}>
				<BrowserRouter>
					<Routes>
						<Route path="/" element={<MainLayout />}>
							<Route index element={<Home />} />
							<Route path="blog" element={<Blog />} />
							<Route path="blog/:slug" element={<DynamicPost />} />
							<Route path="projects" element={<Projects />} />
							<Route path="projects/:slug" element={<DynamicProject />} />
							<Route path="talks" element={<Talks />} />
							<Route path="talks/:slug" element={<DynamicTalk />} />
							<Route path="live-nhl" element={<NhlPredictor />} />
							<Route path="live-nhl/:date" element={<NhlPredictor />} />
							<Route
								path="live-nhl/game/:gameId/:slug?"
								element={<NhlPredictor />}
							/>
							<Route path="search" element={<Search />} />
							<Route path="lab/latent" element={<LatentLab />} />
							<Route path="*" element={<NotFound />} />
						</Route>
					</Routes>
				</BrowserRouter>
			</TooltipProvider>
		</ThemeProvider>
	);
}

export default App;
