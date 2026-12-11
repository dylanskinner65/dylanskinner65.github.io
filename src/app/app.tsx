import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouter } from "@/app/router";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

// Server data (currently the live NHL dashboard) is loaded through TanStack
// Query instead of effects. Play-by-play payloads are large, so don't refetch
// on every tab focus; live games poll explicitly instead.
const queryClient = new QueryClient({
	defaultOptions: {
		queries: { staleTime: 30_000, refetchOnWindowFocus: false },
	},
});

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeProvider>
				<TooltipProvider delayDuration={200}>
					<AppRouter />
				</TooltipProvider>
			</ThemeProvider>
		</QueryClientProvider>
	);
}
