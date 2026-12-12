import type { NhlEventType } from "@/features/nhl/types";
import { parseTimeInPeriod } from "@/features/nhl/utils/plays";

interface IceRow {
	away: number[];
	home: number[];
	description: string;
}

interface Shift {
	start: number;
	end: number;
}

interface Shifts {
	byNumber: Record<number, Shift[]>;
	through: number;
}

export interface IceReports {
	gameId: number;
	plays?: Record<string, IceRow[]>;
	away?: Shifts;
	home?: Shifts;
}

const codes: Record<string, NhlEventType> = {
	FAC: "FACEOFF",
	SHOT: "SHOT-ON-GOAL",
	MISS: "MISSED-SHOT",
	BLOCK: "BLOCKED-SHOT",
	GOAL: "GOAL",
	PENL: "PENALTY",
	DELPEN: "DELAYED-PENALTY",
	HIT: "HIT",
	GIVE: "GIVEAWAY",
	TAKE: "TAKEAWAY",
	STOP: "STOPPAGE",
	PSTR: "PERIOD-START",
	PEND: "PERIOD-END",
	GEND: "GAME-END",
};

function periodNumber(value: string) {
	if (/^[1-9]\d?$/.test(value)) return Number(value);
	const overtime = value.match(/^(\d?)OT$/);
	return overtime ? 3 + Number(overtime[1] || 1) : null;
}

// Read only the NHL's fixed report fields as text. Even a detached browser
// document could request images, frames or other resources in these files.
function numbers(cell: string) {
	return Array.from(
		cell.matchAll(/<font\b[^<>]*>\s*(\d{1,2})\s*<\/font>/gi),
		(m) => Number(m[1]),
	);
}

function parsePlays(html: string) {
	const plays: IceReports["plays"] = {};
	// Only the outer eight cells have bottom borders. The last two
	// contain a nested table per player, visitor first.
	for (const row of html.split(/<tr\s+id="PL-\d+"/i, 2001).slice(1)) {
		const cells = row.split(/<td\b[^<>]{0,180}\bbborder\b[^<>]{0,180}>/i, 10);
		if (cells.length < 9) continue;
		const field = (i: number) =>
			cells[i].split("<", 1)[0].replaceAll("&nbsp;", " ").trim();
		const period = periodNumber(field(2));
		const seconds = parseTimeInPeriod(field(4));
		const type = codes[field(5)];
		if (!period || seconds == null || seconds > 1200 || !type) continue;
		const key = `${period}/${seconds}/${type}`;
		plays[key] ??= [];
		plays[key].push({
			away: numbers(cells[7]),
			home: numbers(cells[8]),
			description: field(6).slice(0, 300),
		});
	}
	return Object.keys(plays).length ? plays : undefined;
}

function parseShifts(html: string) {
	const byNumber: Shifts["byNumber"] = {};
	let through = 0;
	const players = html.split(
		/<td\b[^<>]{0,160}\bplayerHeading\b[^<>]{0,160}>/i,
		41,
	);
	for (const player of players.slice(1)) {
		const number = Number(player.match(/^\s*(\d{1,2})\s/)?.[1]);
		if (!number) continue;
		const shifts: Shift[] = [];
		let total = 0;
		for (const row of player.split(/<tr\b/i, 300)) {
			const cells = Array.from(row.matchAll(/<td\b[^<>]*>([^<]*)/gi), (m) =>
				m[1].trim(),
			);
			// The per-player summary also detects cut-off reports and missing rows.
			if (cells[0] === "TOT") {
				if (
					shifts.length &&
					shifts.length === Number(cells[1]) &&
					total === parseTimeInPeriod(cells[3])
				) {
					byNumber[number] = shifts;
					through = Math.max(through, shifts[shifts.length - 1].end);
				}
				break;
			}
			if (cells.length !== 6 || !/^\d+$/.test(cells[0])) continue;
			const period = periodNumber(cells[1]);
			const start = parseTimeInPeriod(cells[2].split(" ", 1)[0]);
			const end = parseTimeInPeriod(cells[3].split(" ", 1)[0]);
			if (
				!period ||
				start == null ||
				end == null ||
				end > 1200 ||
				end < start ||
				end - start !== parseTimeInPeriod(cells[4]) ||
				Number(cells[0]) !== shifts.length + 1
			)
				break;
			const offset = (period - 1) * 1200;
			if (start + offset < (shifts.at(-1)?.end ?? 0)) break;
			shifts.push({ start: start + offset, end: end + offset });
			total += end - start;
		}
	}
	return Object.keys(byNumber).length ? { byNumber, through } : undefined;
}

async function report<T>(
	url: string,
	signal: AbortSignal,
	limit: number,
	parse: (html: string) => T,
) {
	// A stalled shift report must not keep the other two reports from
	// reaching the dashboard. Propagate caller cancellation separately.
	const controller = new AbortController();
	const cancel = () => controller.abort();
	const timeout = setTimeout(cancel, 10_000);
	signal.addEventListener("abort", cancel, { once: true });
	try {
		const response = await fetch(url, {
			signal: controller.signal,
			credentials: "omit",
		});
		if (!response.ok || !response.body) return;
		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		let html = "";
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			limit -= value.byteLength;
			if (limit < 0) {
				await reader.cancel();
				return;
			}
			html += decoder.decode(value, { stream: true });
		}
		html += decoder.decode();
		const gameNumber = html.match(/>Game (\d{4})<\/td>/)?.[1];
		if (gameNumber && !url.endsWith(`${gameNumber}.HTM`)) return;
		return parse(html);
	} catch {
		// Live reports are published separately. Keep any that were available.
		signal.throwIfAborted();
	} finally {
		clearTimeout(timeout);
		signal.removeEventListener("abort", cancel);
	}
}

export async function loadIceReports(
	gameId: number,
	signal: AbortSignal,
): Promise<IceReports> {
	signal.throwIfAborted();
	const id = String(gameId);
	if (!/^\d{10}$/.test(id)) return { gameId };
	const year = Number(id.slice(0, 4));
	const url = (code: string) =>
		`https://www.nhl.com/scores/htmlreports/${year}${year + 1}/${code}${id.slice(4)}.HTM`;
	const [plays, away, home] = await Promise.all([
		report(url("PL"), signal, 4_000_000, parsePlays),
		report(url("TV"), signal, 1_000_000, parseShifts),
		report(url("TH"), signal, 1_000_000, parseShifts),
	]);
	signal.throwIfAborted();
	return { gameId, plays, away, home };
}
