import { Menu, Search } from "lucide-react";
import { type FocusEvent, Suspense } from "react";
import { Outlet, Link as RouterLink, useLocation } from "react-router-dom";
import {
	CommandPalette,
	openCommandPalette,
} from "@/app/layout/command-palette";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { Separator } from "@/components/ui/separator";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const RESUME = "/resume.pdf";

const NAV = [
	{ to: "/", label: "Index" },
	{ to: "/blog", label: "Blog" },
	{ to: "/projects", label: "Projects" },
	{ to: "/talks", label: "Talks" },
	{ to: "/live-nhl", label: "Live NHL", live: true },
];

const FOOTER = [
	{ href: "https://github.com/dylanskinner65", label: "Github" },
	{ href: "https://linkedin.com/in/dylanskinner65", label: "LinkedIn" },
	{ href: "mailto:DylanSkinner65@gmail.com", label: "Contact" },
];

const IS_MAC =
	typeof navigator !== "undefined" &&
	/Mac|iPhone|iPad/.test(navigator.userAgent);

function LiveDot() {
	return (
		<span
			aria-hidden="true"
			className="size-1.5 shrink-0 rounded-full bg-success"
		/>
	);
}

function RouteFallback() {
	return (
		<div className="min-h-screen space-y-4 pt-8">
			<Skeleton className="h-10 w-2/3" />
			<Skeleton className="h-4 w-full max-w-xl" />
			<Skeleton className="h-4 w-full max-w-lg" />
		</div>
	);
}

function useIsActive() {
	const { pathname } = useLocation();
	return (to: string) =>
		pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));
}

/**
 * Radix doesn't scroll when it wraps the focus from the last stop to the first.
 * A press is left alone, as moving the link under it would lose the click.
 */
function showFocused({ target }: FocusEvent<HTMLElement>) {
	if (target.matches(":focus-visible")) {
		target.scrollIntoView({ block: "nearest" });
	}
}

export function MainLayout() {
	const isActive = useIsActive();
	const liveNhl = isActive("/live-nhl");

	return (
		<div className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
			<CommandPalette />

			<header
				className={cn(
					"mx-auto w-full max-w-7xl px-4 sm:px-16 sm:pt-12 md:px-24",
					liveNhl ? "pt-3" : "pt-6",
				)}
			>
				<div
					className={cn(
						"flex flex-wrap items-center justify-between gap-4 border-b pb-6",
						liveNhl && "max-sm:pb-3",
					)}
				>
					<RouterLink
						to="/"
						className="group min-w-0 font-serif text-2xl italic tracking-tight transition-colors hover:text-primary md:text-3xl"
					>
						Dylan Skinner<span className="hidden min-[26rem]:inline"> / </span>
						<span className="block font-sans text-base not-italic text-muted-foreground transition-colors group-hover:text-primary min-[26rem]:inline min-[26rem]:text-lg md:text-xl">
							Researcher
						</span>
					</RouterLink>

					<div className="flex items-center gap-1">
						<NavigationMenu viewport={false} className="hidden xl:flex">
							<NavigationMenuList>
								{NAV.map((item) => (
									<NavigationMenuItem key={item.to}>
										<NavigationMenuLink
											asChild
											active={isActive(item.to)}
											className={cn(
												navigationMenuTriggerStyle(),
												"flex-row gap-1.5 bg-transparent text-sm font-normal text-muted-foreground data-[active]:text-foreground",
											)}
										>
											<RouterLink to={item.to}>
												{item.label}
												{item.live && <LiveDot />}
											</RouterLink>
										</NavigationMenuLink>
									</NavigationMenuItem>
								))}
								<NavigationMenuItem>
									<NavigationMenuLink
										asChild
										className={cn(
											navigationMenuTriggerStyle(),
											"bg-transparent text-sm font-normal text-muted-foreground",
										)}
									>
										<a href={RESUME} target="_blank" rel="noreferrer">
											Resume
										</a>
									</NavigationMenuLink>
								</NavigationMenuItem>
							</NavigationMenuList>
						</NavigationMenu>

						<Separator
							orientation="vertical"
							className="mx-2 hidden data-[orientation=vertical]:h-5 xl:block"
						/>

						<Button
							variant="outline"
							size="sm"
							onClick={(event) => openCommandPalette(event.currentTarget)}
							aria-label="Search"
						>
							<Search />
							<span className="hidden sm:inline">Search…</span>
							<Kbd className="hidden sm:inline-flex">
								{IS_MAC ? "⌘K" : "Ctrl K"}
							</Kbd>
						</Button>
						<ThemeToggle />

						<Sheet>
							<SheetTrigger asChild>
								<Button
									variant="ghost"
									size="icon"
									className="xl:hidden"
									aria-label="Open menu"
								>
									<Menu />
								</Button>
							</SheetTrigger>
							<SheetContent
								side="right"
								className="w-64 max-w-11/12"
								onFocus={showFocused}
							>
								{/* The title scrolls with the links, so that both fit on a short
								    screen. The scroll padding keeps a focused link clear of Close. */}
								<div className="flex min-h-0 scroll-pt-15 scroll-pb-4 flex-col gap-4 overflow-y-auto overscroll-contain pb-4">
									<SheetHeader className="pr-14">
										<SheetTitle className="font-serif text-xl italic">
											Dylan Skinner
										</SheetTitle>
									</SheetHeader>
									<nav className="flex flex-col gap-1 px-4">
										{NAV.map((item) => (
											<SheetClose key={item.to} asChild>
												<Button
													asChild
													variant={isActive(item.to) ? "secondary" : "ghost"}
													className="justify-start"
												>
													<RouterLink
														to={item.to}
														aria-current={
															isActive(item.to) ? "page" : undefined
														}
													>
														{item.label}
														{item.live && <LiveDot />}
													</RouterLink>
												</Button>
											</SheetClose>
										))}
										<Button asChild variant="ghost" className="justify-start">
											<a href={RESUME} target="_blank" rel="noreferrer">
												Resume
											</a>
										</Button>
									</nav>
								</div>
							</SheetContent>
						</Sheet>
					</div>
				</div>
			</header>

			<main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-16 sm:px-16 sm:pt-12 sm:pb-24 md:px-24 md:pb-32">
				<Suspense fallback={<RouteFallback />}>
					<Outlet />
				</Suspense>
			</main>

			<footer className="@container border-t">
				<div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-6 px-4 py-12 sm:px-16 md:px-24 md:@2xl:flex-row">
					<p className="text-sm text-muted-foreground">
						Dylan Skinner, 2026. The map is rebuilt every time I publish.
					</p>
					<div className="flex max-w-full shrink-0 flex-wrap justify-center gap-2">
						{FOOTER.map((l) => (
							<Button key={l.href} asChild variant="muted-link" size="sm">
								<a
									href={l.href}
									target={l.href.startsWith("http") ? "_blank" : undefined}
									rel="noreferrer"
								>
									{l.label}
								</a>
							</Button>
						))}
					</div>
				</div>
			</footer>
		</div>
	);
}
