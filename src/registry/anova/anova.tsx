import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Heading, Spread, Table, Test } from "@/registry/anova/experiment";
import { colors, Grove, names, Seedling } from "@/registry/anova/grove";
import { heights } from "@/registry/anova/model";
import { FigureFrame } from "@/registry/figure-frame";
import { FigureLinks } from "@/registry/figure-links";
import { Tex } from "@/registry/tex";
import {
	blue,
	green,
	ink,
	orange,
	pencil,
} from "@/registry/visualization/colors";
import { Options, Slider } from "@/registry/visualization/controls";
import { fmt } from "@/registry/visualization/format";
import { clamp } from "@/registry/visualization/scale";
import "@/registry/anova/anova.css";

const sketches = [
	<g key="a">
		{[29, 16, 34].map((v, i) => (
			<Seedling
				key={v}
				x={21 + i * 23}
				y={43 - v}
				base={43}
				step={20}
				c={colors[i]}
				i={i}
			/>
		))}
		<path stroke={pencil} d="M7 44H81" />
	</g>,
	<g key="b">
		{[
			[12, 23, 14, 34, 19],
			[34, 27, 40, 32, 42],
			[15, 20, 8, 35, 26],
		].map((list, i) => (
			<g key={colors[i]}>
				<path
					d={
						"M" +
						(4 + 28 * i) +
						" " +
						list.reduce((a, b) => a + b, 0) / list.length +
						"h23"
					}
					stroke={colors[i]}
					strokeWidth={2}
				/>
				{list.map((y, j) => (
					<circle
						key={y}
						cx={6 + 28 * i + j * 4.5}
						cy={y}
						fill={colors[i]}
						stroke="none"
						r="2.4"
					/>
				))}
			</g>
		))}
	</g>,
	<g key="c">
		{colors.map((c, i) => (
			<g key={c}>
				<rect
					x={6 + 10 * i}
					y={10}
					width="7"
					height="30"
					rx="2"
					fill={c}
					fillOpacity=".18"
					stroke={c}
				/>
				<rect
					x="61"
					y={6 + 14 * i}
					width="18"
					height="11"
					rx="2"
					fill={c}
					fillOpacity=".18"
					stroke={c}
				/>
			</g>
		))}
		<path d="M39 26H54M48 20L54 26L48 32" stroke={pencil} />
	</g>,
	<g key="d">
		<rect x="9" y="9" width="70" height="35" rx="4" stroke={pencil} />
		<path stroke={pencil} d="M10 20H78M10 32H78M33 9V44M49 9V44M64 9V44" />
		<path
			stroke={blue}
			strokeWidth="4"
			d="M16 26H26M39 26H43M54 26H59M69 26H73"
		/>
		<path stroke={green} strokeWidth="3" d="M16 38H26M39 38H43M54 38H59" />
	</g>,
	<g key="e">
		<path
			d="M45 32 Q59 41 80 42V44H45Z"
			fill={blue}
			stroke="none"
			opacity=".32"
		/>
		<path d="M8 6C16 12 22 42 80 42" stroke={ink} strokeWidth="2.1" />
		<path stroke={orange} strokeDasharray="3 3" d="M31 9V44" />
		<path stroke={blue} strokeWidth="2" d="M45 9V44H81" />
		<circle cx="45" cy="36" r="3" fill={blue} stroke="none" />
	</g>,
];
function Trees() {
	const [pick, choose] = useState(-1),
		chosen = pick >= 0;
	return (
		<FigureFrame
			number={1}
			title="Which trees grew tallest?"
			reset={() => choose(-1)}
			resetLabel="Reset prediction"
			caption={
				chosen
					? (pick === 2 ? "You got it. " : "") +
						"The slow-release group averages $17.80$, just $0.49$ above the control. The deficient group averages $11.70$. How much of a difference is enough?"
					: "Each plant represents one of the $30$ trees in the experiment. Pick the group you think has the greatest average height."
			}
			next={chosen ? { label: "Keep the means fixed", target: 2 } : undefined}
		>
			<Heading>
				{chosen ? (
					"Dashed lines show means"
				) : (
					<>
						<Tex>10</Tex> trees per group
					</>
				)}
			</Heading>
			<Grove trees show={chosen} height={289} />
			<div className="ask">
				{chosen ? "Your prediction" : "Which group has the highest mean?"}
			</div>
			<Options
				flush
				names={names}
				label="Predict the highest mean"
				active={pick}
				select={choose}
			/>
		</FigureFrame>
	);
}
function Rows() {
	const [row, setRow] = useState(14),
		[stage, setStage] = useState(0);
	const idx = Math.floor((row - 1) / 10),
		r = (row - 1) % 10,
		first = clamp((stage ? row - 1 : r) - 2, 0, stage ? 25 : 5);
	const exact = ["Control", "Deficient", "Slow_release"];
	const code = [
		"height_dataset <- data.frame(\n  Control, Deficient, Slow_release\n)",
		"stack_height_dataset <- stack(\n  height_dataset\n)",
		'names(stack_height_dataset) <- c(\n  "Height", "Method"\n)',
	][stage];
	return (
		<FigureFrame
			number={3}
			title="Follow one tree through R"
			resetLabel="Reset tree walkthrough"
			reset={() => {
				setRow(14);
				setStage(0);
			}}
			caption={
				stage === 0 ? (
					<>
						Let’s keep track of the <Tex>{fmt(heights[idx][r], 1)}</Tex> in row{" "}
						<Tex>{r + 1}</Tex> of the {exact[idx]} column. Where will it end up
						when we stack the data?
					</>
				) : stage === 1 ? (
					<>
						R puts each column below the one before it. Our{" "}
						<Tex>{fmt(heights[idx][r], 1)}</Tex> is now in row <Tex>{row}</Tex>.
						The old column name, {exact[idx]}, came with it.
					</>
				) : (
					<>
						We’ve given the columns names that tell us what they mean. We still
						have the same tree, the same height of{" "}
						<Tex>{fmt(heights[idx][r], 1)}</Tex> and the same fertilizer,{" "}
						{exact[idx]}.
					</>
				)
			}
		>
			<Options
				label="R step"
				names={["Data frame", "Stack", "Rename"]}
				active={stage}
				select={setStage}
			/>
			<pre className="my-3 min-h-22">{code}</pre>
			<div className="hint">
				<span>Original measurements</span>
				<span>
					Rows <Tex>{`${first + 1}\\text{–}${first + 5}`}</Tex> of{" "}
					<Tex>{stage ? 30 : 10}</Tex>
				</span>
			</div>
			<table aria-label="Five rows from the original experiment">
				<thead>
					<tr>
						<th>#</th>
						{(stage === 0
							? exact
							: stage === 1
								? ["values", "ind"]
								: ["Height", "Method"]
						).map((t, k) => (
							<th key={t} style={{ color: stage ? ink : colors[k] }}>
								{t}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{Array.from({ length: 5 }, (_, i) => {
						const item = i + first,
							j = Math.floor(item / 10),
							pos = item % 10;
						return (
							<tr key={item}>
								<th>
									<Tex>{item + 1}</Tex>
								</th>
								{stage === 0 ? (
									heights.map((g, col) => (
										<td
											key={exact[col]}
											className={item === r && col === idx ? "lit" : ""}
										>
											<Tex>{fmt(g[item], 1)}</Tex>
										</td>
									))
								) : (
									<>
										<td className={item === row - 1 ? "lit" : ""}>
											<Tex>{fmt(heights[j][pos], 1)}</Tex>
										</td>
										<td
											className={item === row - 1 ? "lit" : ""}
											style={{ color: colors[j] }}
										>
											{exact[j]}
										</td>
									</>
								)}
							</tr>
						);
					})}
				</tbody>
			</table>
			<div className="lines">
				<Slider
					min={1}
					max={30}
					value={row}
					step={1}
					label="Tree number"
					onChange={setRow}
					format={(v) => String(v)}
				/>
			</div>
			<div className="actions">
				<Button
					variant="flat-outline"
					className="h-11"
					onClick={() => setStage(stage - 1)}
					disabled={stage === 0}
				>
					Back
				</Button>
				<Button className="h-11" onClick={() => setStage((stage + 1) % 3)}>
					{["Apply stack()", "Rename columns", "Start over"][stage]}
				</Button>
			</div>
		</FigureFrame>
	);
}

const views = {
	index: () => (
		<FigureLinks
			sketches={sketches}
			labels={[
				["Tree heights", "Trees"],
				["Spread", "Spread"],
				["Stack in R", "Stack"],
				["ANOVA table", "Table"],
				["F test", "F test"],
			]}
		/>
	),
	trees: Trees,
	stack: Rows,
	spread: Spread,
	table: Table,
	test: Test,
};
export type AnovaView = keyof typeof views;
export default function Anova({ view }: { view: AnovaView }) {
	const View = views[view];
	return <View />;
}
