import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MapGraph } from "@/registry/convex/graph";
import { flowAt, totalCost, upgrade } from "@/registry/convex/model";
import { action } from "@/registry/convex/parts";
import { FigureFrame } from "@/registry/figure-frame";
import { Tex } from "@/registry/tex";
import {
	green,
	ink,
	orange,
	paper,
	pencil,
	primary,
	purple,
	rose,
} from "@/registry/visualization/colors";
import { Options, Readouts, Slider } from "@/registry/visualization/controls";
import { Legend } from "@/registry/visualization/legend";
import { math } from "@/registry/visualization/math-text";
import { Plot } from "@/registry/visualization/plot";
import { snap } from "@/registry/visualization/scale";
import { Equation, Workings } from "@/registry/visualization/workings";
export function Delivery() {
	const [k, via] = useState(1),
		[j, direct] = useState(2),
		[mode, setMode] = useState(0);
	const f = flowAt(k, j),
		left = 5 - k - j,
		price = totalCost(f);
	const note = left
		? `$${left}$ ${left === 1 ? "unit is" : "units are"} still at $B$. Send ${left === 1 ? "it" : "them"} straight to $F$ or through $C$. Each road can carry $6$ units.`
		: `Everything arrived for $${price}$ dollars. ${k === 4 ? "The road from $B$ to $C$ is full. Could changing any of the other shipments save us more?" : "Take one unit off the direct route and send it through $C$. Do we pay the same amount?"}`;
	return (
		<FigureFrame
			title="Can you finish the deliveries?"
			resetLabel="Reset deliveries"
			number={1}
			reset={() => {
				via(1);
				direct(2);
				setMode(0);
			}}
			caption={note}
			details={
				<Workings>
					<p>
						Each number on a road tells us how much we sent. Switch to the unit
						costs and multiply the two numbers for each road. For example, the
						shipment from <Tex>A</Tex> to <Tex>B</Tex> costs{" "}
						<Tex>{"6\\cdot 2=12"}</Tex> dollars.
					</p>
					<p>
						Leaving out the last <Tex>5</Tex> units at <Tex>B</Tex>, the
						shipments cost <Tex>61</Tex> dollars. A unit sent directly costs{" "}
						<Tex>9</Tex>. A unit going through <Tex>C</Tex> costs{" "}
						<Tex>5+2=7</Tex>.
					</p>
					<Equation>{`61+9(${j})+7(${k})=${price}`}</Equation>
				</Workings>
			}
		>
			<Options
				label="Road labels"
				names={["Units sent", "Cost per unit"]}
				active={mode}
				select={setMode}
			/>
			<Legend
				items={[
					[primary, "Through $C$"],
					[purple, "Direct"],
					[pencil, "Other roads"],
				]}
				renderLabel={math}
			/>
			<MapGraph flows={f} mode={mode} missing={left} />
			<Readouts
				items={[
					["Left at $B$", String(left), left ? orange : green],
					["Arrived at $F$", `${10 - left}/10`, left ? ink : green],
					["Cost (USD)", String(price), ink],
				]}
			/>
			<div className="route-pair">
				{(
					[
						[k, via, "Through C", 4, primary],
						[j, direct, "Direct", 5, purple],
					] as const
				).map(([v, fn, name, max, color]) => (
					<div key={name}>
						<span style={{ color }}>
							{name === "Direct"
								? math("$B \\to F$")
								: math("$B \\to C \\to F$")}
						</span>
						<div>
							<Button
								variant="flat-outline"
								size="icon"
								className="size-11"
								aria-label={`Remove one unit · ${name}`}
								aria-disabled={v === 0}
								onClick={() => v && fn(v - 1)}
							>
								<Minus />
							</Button>
							<Tex>{String(v)}</Tex>
							<Button
								variant="flat-outline"
								size="icon"
								className="size-11"
								aria-label={`Send one unit · ${name}`}
								aria-disabled={!left || v === max}
								onClick={() => left && v < max && fn(v + 1)}
							>
								<Plus />
							</Button>
						</div>
					</div>
				))}
			</div>
		</FigureFrame>
	);
}
export function Network() {
	const [k, set] = useState(2),
		[mode, setMode] = useState(0);
	const flows = flowAt(k),
		total = totalCost(flows);
	const note = mode
		? "The direct route costs $9$ per unit. Going through $C$ costs $5+2=7$. Why don’t we just send everything through $C$?"
		: k === 4
			? "The edge from $B$ to $C$ is full. Of the $6$ units that arrive, $C$ keeps $2$ and sends $4$ on to $F$. That leaves $1$ unit going directly from $B$ to $F$. Is there another way to send it?"
			: "We can send more through $C$ and less directly to $F$. Everyone still gets what they need. What happens to the total cost?";
	return (
		<FigureFrame
			number={6}
			title="Can we make it cheaper?"
			resetLabel="Reset network"
			reset={() => {
				set(2);
				setMode(0);
			}}
			caption={note}
			details={
				<Workings>
					<p>
						Each edge can carry at most <Tex>6</Tex> units. If <Tex>k</Tex>{" "}
						units pass through <Tex>C</Tex> on the way to <Tex>F</Tex>, we need
						to send two extra units to meet the demand at <Tex>C</Tex>.
					</p>
					<Equation>{"x_{BC}=2+k,\\quad x_{CF}=k,\\quad x_{BF}=5-k"}</Equation>
					<p>
						Keeping the other routes fixed, each unit we reroute saves us{" "}
						<Tex>2</Tex>.
					</p>
					<Equation>{`106-2(${k})=${total}`}</Equation>
				</Workings>
			}
		>
			<Options
				label="Edge labels"
				names={["Flow", "Cost per unit"]}
				active={mode}
				select={setMode}
			/>
			<Legend
				renderLabel={math}
				items={[
					[green, "$+$ Supply", "ring"],
					[orange, "$-$ Demand", "ring"],
					[pencil, mode ? "Unit cost" : "Units sent"],
				]}
			/>
			<MapGraph mode={mode} flows={flows} />
			<Readouts
				items={[
					["Via $C$", String(k), primary],
					["Direct", String(5 - k), purple],
					["Total cost", String(total), ink],
				]}
			/>
			<div className="rule">
				<Slider
					name="Units routed through C"
					label={math("Via $C$")}
					min={0}
					max={4}
					step={1}
					value={k}
					format={String}
					onChange={set}
				/>
			</div>
			<div className="actions">
				{action(
					"Fill the cheaper route",
					() => {
						set(4);
						setMode(0);
					},
					k === 4 && !mode,
				)}
			</div>
		</FigureFrame>
	);
}
const plans = [6, 7, 8, 9].map(upgrade);
const capacityRange = { min: 6, max: 9, step: 1 };
export function Capacity() {
	const [cap, set] = useState(6),
		[view, setView] = useState(0);
	const { flows, shipping: cost, paid, total } = upgrade(cap),
		saved = 98 - total;
	const note = [
		"It costs a dollar to increase the limit by one unit. Would you pay it? Watch what happens to the shipment going straight from $B$ to $F$.",
		"We paid $1$ dollar and saved $2$ on shipping. Would you buy another unit of capacity?",
		"We bought space for $8$ units, but at most $7$ are available at $B$. We’re back where we started financially.",
		"We spent $3$ dollars to save $2$. The last two units of space went unused.",
	][cap - 6];
	return (
		<FigureFrame
			title="Would you pay a dollar?"
			number={8}
			resetLabel="Reset capacity"
			reset={() => {
				set(6);
				setView(0);
			}}
			caption={note}
			details={
				<Workings>
					<p>
						With room for one more unit, we can replace the direct trip with two
						cheaper ones. The change in shipping cost is
					</p>
					<Equation>{"5+2-9=-2."}</Equation>
					<p>
						At the selected limit we pay for <Tex>{paid}</Tex> extra units of
						capacity. Compared with the original plan, the net savings are
					</p>
					<Equation>{`98-(${cost}+${paid})=${saved}.`}</Equation>
					<p>
						The shadow price refers to the shipping cost alone. Once all the
						supply at <Tex>B</Tex> goes through <Tex>C</Tex>, increasing that
						road’s capacity further saves nothing.
					</p>
				</Workings>
			}
		>
			<Options
				label="Capacity view"
				names={["Shipments", "Compare costs"]}
				active={view}
				select={setView}
			/>
			{view ? (
				<Plot
					max={560}
					height={(w) => (w < 440 ? 239 : 277)}
					margin={{ left: 42, top: 20, right: 31, bottom: 31 }}
					label="Shipping costs fall from 98 to 96, then stay flat. Including upgrades the costs are 98, 97, 98 and 99."
					x={{ domain: [5.9, 9.1], ticks: [6, 7, 8, 9] }}
					y={{ domain: [95.6, 99.4], ticks: [96, 97, 98, 99] }}
					pick={({ x }) => set(snap(x, capacityRange))}
				>
					{({ x, y, top, bottom }) => (
						<>
							<path
								data-capacity-guide=""
								d={`M${x(cap)} ${top}V${bottom}`}
								stroke={pencil}
								strokeDasharray="3 4"
							/>
							{[plans.map((p) => p.shipping), plans.map((p) => p.total)].map(
								(list, i) => (
									<g
										key={i ? "with-upgrades" : "shipping"}
										stroke={i ? purple : green}
										fill={paper}
										strokeWidth={2.4}
									>
										<path
											d={list
												.map((v, j) => `${(j ? "L" : "M") + x(6 + j)} ${y(v)}`)
												.join(" ")}
											fill="none"
											strokeDasharray={i ? "5 4" : ""}
										/>
										{list.map((v, j) => (
											<circle
												key={x(j + 6)}
												cx={x(j + 6)}
												cy={y(v)}
												r={cap === j + 6 ? 6 : 4}
												fill={cap === j + 6 ? (i ? purple : green) : paper}
											/>
										))}
									</g>
								),
							)}
						</>
					)}
				</Plot>
			) : (
				<MapGraph mode={0} flows={flows} capacity />
			)}
			{view ? (
				<Legend
					items={[
						[green, "Shipping"],
						[purple, "With upgrades", "dash"],
					]}
				/>
			) : (
				<div className="sub">
					{math(
						`Road $B \\to C$ carries $${flows[2]}$ of $${cap}$ units. ${flows[5] === 0 ? "No direct shipment remains." : "One unit still travels directly."}`,
					)}
				</div>
			)}
			<div className="rule">
				<Slider
					label={math("Capacity of $B \\to C$")}
					name="Capacity of BC"
					{...capacityRange}
					value={cap}
					onChange={set}
					format={String}
				/>
			</div>
			<Readouts
				items={[
					["Shipping", String(cost), green],
					["Upgrades", String(paid), ink],
					["Total", String(total), purple],
					[
						"Net savings",
						String(saved),
						saved < 0 ? rose : saved > 0 ? green : ink,
					],
				]}
			/>
			<div className="actions">
				<Button
					size="sm"
					variant="flat-outline"
					className="h-11"
					disabled={cap === 6}
					onClick={() => set(cap - 1)}
				>
					Undo upgrade
				</Button>
				{action("Buy another unit", () => set(cap + 1), cap === 9)}
			</div>
		</FigureFrame>
	);
}
