import katex from "katex"; // expect: no-direct-katex
import "katex/dist/katex.min.css"; // expect: no-direct-katex
import rehypeKatex from "rehype-katex"; // expect: no-direct-katex

export const later = () => import("katex"); // expect: no-direct-katex
export const fixtures = [katex, rehypeKatex];
