import { useMemo, useState } from "react";
import { FigureFrame } from "@/registry/figure-frame";
import { formula, kind, type Shape } from "@/registry/optimization/model";
import { Controls, Row, Verdict } from "@/registry/optimization/parts";
import { Surface, view } from "@/registry/optimization/surface";
import { Tex } from "@/registry/tex";
import { Options, Slider } from "@/registry/visualization/controls";
import { useRotation } from "@/registry/visualization/rotation";
import { Equation, Workings } from "@/registry/visualization/workings";

const matrix = ({ first, second }: Shape) =>
	`D^2f(0,0)=\\begin{bmatrix}${first}&0\\\\0&${second}\\end{bmatrix}`;

/** What the drawing shows, for someone who can't see it. */
const spoken = (shape: Shape) =>
	`${kind(shape)} at the origin. The surface has second derivatives of ${shape.first} along x and ${shape.second} along y there${shape.fourth ? `, ${shape.fourth > 0 ? "plus" : "minus"} y to the fourth` : ""}.`;

const surfaces = [
	{
		name: "Bowl",
		shape: { first: 8, second: 4, fourth: 0 },
		caption:
			"The origin is a minimizer. Now turn the bowl upside down. What happens to the gradient at the origin?",
	},
	{
		name: "Hill",
		shape: { first: -8, second: -4, fourth: 0 },
		caption:
			"The origin is the only critical point of our function. Try the bowl and the saddle. What stays the same?",
	},
	{
		name: "Saddle",
		shape: { first: 8, second: -4, fourth: 0 },
		caption:
			"Along the $x$-axis the origin looks like a minimum. Along the $y$-axis it looks like a maximum. We would have missed this if we had checked just one direction.",
	},
];
const HILL = 1;

/** Figure 3: three surfaces that share a zero gradient. */
export function Stationary() {
	const [choice, setChoice] = useState(HILL);
	const rotation = useRotation(view);
	const { shape, caption } = surfaces[choice];
	return (
		<FigureFrame
			number={3}
			title="Is a zero gradient enough?"
			resetLabel="Reset surface"
			reset={() => {
				setChoice(HILL);
				rotation.reset();
			}}
			caption={caption}
			details={
				<Workings>
					<Equation>{formula(shape)}</Equation>
					<Equation>
						{`\\begin{aligned}\\nabla f(x,y)&=(${shape.first}x,\\ ${shape.second}y)\\\\\\nabla f(0,0)&=(0,0)\\end{aligned}`}
					</Equation>
					<Equation>{matrix(shape)}</Equation>
				</Workings>
			}
		>
			<Options
				label="Surface"
				names={surfaces.map(({ name }) => name)}
				active={choice}
				select={(i) => {
					rotation.pause();
					setChoice(i);
				}}
			/>
			<Row>
				<Tex>{formula(shape)}</Tex>
				<Verdict>{kind(shape)}</Verdict>
			</Row>
			<Surface
				shape={shape}
				lift={0.18}
				rotation={rotation}
				label={spoken(shape)}
			/>
			<div className="my-2 text-center text-base">
				<Tex>{"\\nabla f(0,0)=(0,0)"}</Tex>
			</div>
		</FigureFrame>
	);
}

function explain({ first, second }: Shape) {
	if (first * second < 0)
		return `We go uphill along the ${first > 0 ? "first" : "second"} axis and downhill along the other. What happens if we make both eigenvalues positive?`;
	if (first * second > 0)
		return first > 0
			? "No matter which direction we move from the origin, we go uphill. Both eigenvalues are positive. Try setting one of them equal to zero."
			: "Both eigenvalues are negative. Moving away from the origin in any direction takes us downhill.";
	if (first || second)
		return `One direction is flat. Here we have a whole line of ${first + second > 0 ? "minimizers" : "maximizers"}. The second-order test alone is inconclusive.`;
	return "Every point gives us the same value. The Hessian alone can’t settle what happens when both eigenvalues are zero.";
}

/** The fourth powers that share a Hessian at the origin. */
const fourths = [
	{
		fourth: -1,
		name: "$-y^4$",
		spoken: "Subtract y to the fourth",
		caption:
			"Along the $y$-axis, we now have $-y^4$. We can go downhill even though the Hessian at the origin hasn’t changed.",
	},
	{
		fourth: 0,
		name: "$0$",
		spoken: "No fourth power",
		caption:
			"Every point on the $y$-axis gives us the same value. What changes if we add $y^4$?",
	},
	{
		fourth: 1,
		name: "$+y^4$",
		spoken: "Add y to the fourth",
		caption:
			"The only way to make both terms zero is to be at the origin. What if we subtract $y^4$ instead? Watch what happens to the Hessian.",
	},
];
const start = { first: 3, second: -2 };
const eigenvalue = { min: -4, max: 4, step: 0.5, format: String };

/** Figure 4: choose the eigenvalues, or keep one at zero and add a fourth power. */
export function Hessian() {
	const [{ first, second }, setEigenvalues] = useState(start);
	const [zero, setZero] = useState(false);
	const [power, setPower] = useState(2);
	const rotation = useRotation(view);
	const shape = useMemo(
		() =>
			zero
				? { first: 2, second: 0, fourth: fourths[power].fourth }
				: { first, second, fourth: 0 },
		[zero, power, first, second],
	);
	const change = (patch: Partial<typeof start>) => {
		rotation.pause();
		setEigenvalues({ first, second, ...patch });
	};
	return (
		<FigureFrame
			number={4}
			title="What does the Hessian tell us?"
			resetLabel="Reset Hessian"
			reset={() => {
				setEigenvalues(start);
				setZero(false);
				setPower(2);
				rotation.reset();
			}}
			caption={zero ? fourths[power].caption : explain(shape)}
			details={
				<Workings>
					<Equation>{matrix(shape)}</Equation>
					<p>
						When one eigenvalue is zero, consider what we’d miss if we only
						looked at the Hessian.
					</p>
					<Equation>{"x^2+y^4\\qquad x^2-y^4"}</Equation>
					<p>
						Both functions have the same Hessian at the origin. The first has a
						strict minimum there. The second has a saddle point.
					</p>
				</Workings>
			}
		>
			<Options
				label="Hessian example"
				names={["Vary the eigenvalues", "One zero eigenvalue"]}
				active={zero ? 1 : 0}
				select={(i) => {
					rotation.pause();
					setZero(i === 1);
				}}
			/>
			<Row>
				<Tex>{formula(shape)}</Tex>
				<Verdict>{kind(shape)}</Verdict>
			</Row>
			<Surface
				shape={shape}
				lift={0.362}
				rotation={rotation}
				label={spoken(shape)}
			/>
			{zero ? (
				<div className="flex flex-col items-center justify-center gap-2 py-1 @lg:h-23 @lg:flex-row @lg:gap-6">
					<Tex>{matrix(shape)}</Tex>
					<div className="flex w-full @lg:max-w-80">
						<Options
							flush
							label="Fourth-order term"
							names={fourths.map(({ name }) => name)}
							accessibleName={(_, i) => fourths[i].spoken}
							active={power}
							select={(i) => {
								rotation.pause();
								setPower(i);
							}}
						/>
					</div>
				</div>
			) : (
				<Controls>
					<Slider
						label={<Tex>{"\\lambda_1"}</Tex>}
						name="First eigenvalue"
						value={first}
						onChange={(v) => change({ first: v })}
						{...eigenvalue}
					/>
					<Slider
						label={<Tex>{"\\lambda_2"}</Tex>}
						name="Second eigenvalue"
						value={second}
						onChange={(v) => change({ second: v })}
						{...eigenvalue}
					/>
				</Controls>
			)}
		</FigureFrame>
	);
}
