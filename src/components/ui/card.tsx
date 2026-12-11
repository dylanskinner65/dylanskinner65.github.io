import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Cards frame interactive or live content (see DESIGN.md: lists are rows, not
 * cards). Pick a variant and size here instead of restyling at the call site.
 * - variant "callout": the periwinkle-washed summary box on project pages
 * - size "sm": compact side panels; "flush": figures, code and tables that
 *   run to the card's edge
 */
const cardVariants = cva(
	"group/card flex flex-col rounded-xl border text-card-foreground",
	{
		variants: {
			variant: {
				default: "bg-card",
				callout: "border-primary/30 bg-accent",
				/** The "before" side of a comparison. */
				bad: "border-destructive/20 bg-destructive/5",
				/** The "after" side of a comparison. */
				good: "border-success/20 bg-success/5",
			},
			size: {
				default: "gap-6 py-6",
				sm: "gap-3 py-4",
				flush: "gap-0 overflow-hidden py-0",
			},
		},
		defaultVariants: { variant: "default", size: "default" },
	},
);

function Card({
	className,
	variant = "default",
	size = "default",
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
	return (
		<div
			data-slot="card"
			data-variant={variant}
			data-size={size}
			className={cn(cardVariants({ variant, size }), className)}
			{...props}
		/>
	);
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-header"
			className={cn(
				"@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 group-data-[size=sm]/card:px-4 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
				className,
			)}
			{...props}
		/>
	);
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-title"
			className={cn("font-serif text-xl leading-snug italic", className)}
			{...props}
		/>
	);
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-description"
			className={cn("text-sm text-muted-foreground", className)}
			{...props}
		/>
	);
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-action"
			className={cn(
				"col-start-2 row-span-2 row-start-1 self-start justify-self-end",
				className,
			)}
			{...props}
		/>
	);
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-content"
			className={cn("px-6 group-data-[size=sm]/card:px-4", className)}
			{...props}
		/>
	);
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-footer"
			className={cn(
				"flex items-center px-6 group-data-[size=sm]/card:px-4 [.border-t]:pt-6",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	cardVariants,
};
