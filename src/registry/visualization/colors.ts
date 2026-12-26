// The inks for figures. Each is a token, so both themes follow without a
// repaint. Import these instead of writing var(--…) in a figure.
export const ink = "var(--foreground)";
export const pencil = "var(--muted-foreground)";
/** Gridlines and empty cells. */
export const rule = "var(--input)";
/** The page itself, for the ring around a dot or a cutout behind text. */
export const paper = "var(--background)";
/** The value the reader is changing. */
export const primary = "var(--primary)";

// Series inks. They reach 4.5:1 on the page, so matching readouts can use them.
export const blue = "var(--illustration-1)";
export const orange = "var(--illustration-2)";
export const green = "var(--illustration-3)";
export const rose = "var(--illustration-4)";
export const purple = "var(--illustration-5)";
export const teal = "var(--illustration-6)";
export const gold = "var(--illustration-7)";
