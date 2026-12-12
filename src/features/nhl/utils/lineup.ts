import type { IceReports } from "@/features/nhl/api/lineup";
import type {
	Game,
	GameDetail,
	PlayEvent,
	RosterPlayer,
} from "@/features/nhl/types";
import { playTeam } from "@/features/nhl/utils/play-feed";
import { isFinal, parseTimeInPeriod } from "@/features/nhl/utils/plays";

export interface IcePlayer extends Omit<RosterPlayer, "teamId"> {
	goals: number;
	assists: number;
	shots: number;
	hits: number;
	attempts: number;
	wins: number;
	losses: number;
	saves: number;
	against: number;
	toi: number | null;
	shift: number | null;
	credit: "Goal" | "Assist" | null;
}

export interface IceTeam {
	players: IcePlayer[];
	penalties: { name: string; reason: string; minutes: number }[];
}

export interface IceLineup {
	away: IceTeam;
	home: IceTeam;
	mode: "play" | "box" | "unavailable";
}

type Side = "away" | "home";

function player({
	id,
	name,
	number,
	position,
	headshot,
}: RosterPlayer): IcePlayer {
	return {
		id,
		name,
		number,
		position,
		headshot,
		goals: 0,
		assists: 0,
		shots: 0,
		hits: 0,
		attempts: 0,
		wins: 0,
		losses: 0,
		saves: 0,
		against: 0,
		toi: null,
		shift: null,
		credit: null,
	};
}

function count(
	players: Map<number, IcePlayer>,
	play: PlayEvent,
	selected: boolean,
) {
	if (play.period_type === "SO") return;
	const get = (id: number | null) => (id == null ? undefined : players.get(id));
	const shooter = get(play.shooterId);
	const goalie = get(play.goalieId);
	const type = play.event_type;
	if (type === "GOAL") {
		const scorer = get(play.scorerId);
		if (scorer) {
			scorer.goals++;
			if (selected) scorer.credit = "Goal";
		}
		for (const { id } of play.assists) {
			const helper = get(id);
			if (helper) {
				helper.assists++;
				if (selected) helper.credit = "Assist";
			}
		}
	}
	if (type === "GOAL" || type === "SHOT-ON-GOAL") {
		if (shooter) shooter.shots++;
		if (goalie) {
			goalie.against++;
			if (type === "SHOT-ON-GOAL") goalie.saves++;
		}
	}
	if (
		shooter &&
		["SHOT-ON-GOAL", "GOAL", "MISSED-SHOT", "BLOCKED-SHOT"].includes(type)
	)
		shooter.attempts++;
	if (type === "HIT") {
		const hitter = get(play.hitterId);
		if (hitter) hitter.hits++;
	}
	if (type === "FACEOFF") {
		const winner = get(play.winnerId);
		const loser = get(play.loserId);
		if (winner) winner.wins++;
		if (loser) loser.losses++;
	}
}

function matches(
	game: Game,
	play: PlayEvent,
	roster: RosterPlayer[],
	description: string,
) {
	const side = playTeam(play, game);
	const actor =
		play.shooterId ?? play.hitterId ?? play.playerId ?? play.penalty?.playerId;
	if (!side)
		return ["PERIOD-START", "PERIOD-END", "STOPPAGE", "GAME-END"].includes(
			play.event_type,
		);
	const number = (id: number | null, teamId: number) =>
		roster.find((p) => p.teamId === teamId && p.id === id)?.number;
	const team = game[side].abbrev;
	if (play.event_type === "DELAYED-PENALTY" && description === team)
		return true;
	if (!description.startsWith(`${team} `)) return false;
	if (play.event_type === "FACEOFF") {
		const opponent = side === "home" ? game.away : game.home;
		const pair = Array.from(
			description.matchAll(/([A-Z]{2,3}) #(\d+)\b/g),
			(m) => m[0],
		);
		return (
			pair.includes(`${team} #${number(play.winnerId, game[side].id)}`) &&
			pair.includes(`${opponent.abbrev} #${number(play.loserId, opponent.id)}`)
		);
	}
	if (actor)
		return (
			number(actor, game[side].id) ===
			Number(description.match(/#(\d+)\b/)?.[1])
		);
	return (
		play.event_type === "DELAYED-PENALTY" ||
		(play.event_type === "PENALTY" && description.startsWith(`${team} TEAM`))
	);
}

function selectRow(
	game: Game,
	detail: GameDetail,
	reports: IceReports,
	play: PlayEvent,
) {
	if (play.period_type === "SO" || !play.timeRemaining) return;
	const seconds = play.seconds_elapsed - (play.period - 1) * 1200;
	if (play.timeInPeriod && parseTimeInPeriod(play.timeInPeriod) !== seconds)
		return;
	const rows = reports.plays?.[`${play.period}/${seconds}/${play.event_type}`];
	if (!rows?.length) return;
	// PL row numbers are not feed event IDs. Repeated calls (e.g. matching
	// minors) must agree in count, order and participants at this clock.
	const peers = detail.trajectory.filter(
		(p) =>
			p.period === play.period &&
			p.seconds_elapsed === play.seconds_elapsed &&
			p.event_type === play.event_type,
	);
	if (rows.length !== peers.length) return;
	for (const [i, p] of peers.entries()) {
		if (
			!p.timeRemaining ||
			!matches(game, p, detail.roster, rows[i].description)
		)
			return;
		if (i && rows[i].description === rows[i - 1].description) return;
	}
	return rows[peers.indexOf(play)];
}

function onIce(
	roster: IcePlayer[],
	numbers: number[],
	play: PlayEvent,
	side: Side,
) {
	if (
		numbers.length < 4 ||
		numbers.length > 6 ||
		new Set(numbers).size !== numbers.length
	)
		return;
	const players: IcePlayer[] = [];
	for (const number of numbers) {
		const found = roster.filter((p) => p.number === number);
		if (found.length !== 1) return;
		players.push(found[0]);
	}
	const code = play.situationCode;
	const goalies = players.filter((p) => p.position === "G").length;
	const [g, s] = side === "away" ? [0, 1] : [3, 2];
	if (
		code &&
		(!/^[01][3-6][3-6][01]$/.test(code) ||
			goalies !== Number(code[g]) ||
			players.length - goalies !== Number(code[s]))
	)
		return;
	if (!code && (players.length !== 6 || goalies > 1)) return;
	return players;
}

function applyIceTimes(
	players: IcePlayer[],
	shifts: IceReports[Side],
	seconds: number,
	play?: PlayEvent,
) {
	if (!shifts || shifts.through < seconds) return true;
	// The horn, whistle and goal belong to the departing shift. The drop
	// of the puck at the same instant belongs to the arriving shift.
	const restart =
		play?.event_type === "FACEOFF" || play?.event_type === "PERIOD-START";
	for (const p of players) {
		const spans = p.number == null ? undefined : shifts.byNumber[p.number];
		if (!spans) continue;
		let total = 0;
		for (const { start, end } of spans) {
			if (start > seconds) break;
			total += Math.min(end, seconds) - start;
			if (play && (restart ? seconds < end : start < seconds && seconds <= end))
				p.shift = seconds - start;
		}
		if (play && p.shift === null) {
			// A change can coincide with a recorded hit or shot. If neither
			// shift touches this second, the two reports contradict each other.
			if (spans.some((s) => s.start === seconds)) p.shift = 0;
			else if (!spans.some((s) => s.end === seconds)) return false;
		}
		p.toi = total;
	}
	return true;
}

// Only attribute a power play when ordinary minors fully explain the
// short side. A goal can end a minor, so inspect the state before this goal.
function penalties(
	game: Game,
	detail: GameDetail,
	index: number,
	result: IceLineup,
) {
	const goal = detail.trajectory[index];
	if (
		goal.event_type !== "GOAL" ||
		!goal.owner ||
		!goal.situationCode ||
		goal.period > 3
	)
		return;
	const side = goal.owner === "home" ? "away" : "home";
	const short = result[side];
	const missing = 6 - short.players.length;
	if (
		!missing ||
		result[goal.owner].players.length !== 6 ||
		!/^1\d\d1$/.test(goal.situationCode)
	)
		return;
	const calls: IceTeam["penalties"] = [];
	for (let i = index - 1; i >= 0; i--) {
		const play = detail.trajectory[i];
		const elapsed = goal.seconds_elapsed - play.seconds_elapsed;
		if (elapsed >= 600) break;
		if (play.event_type === "GOAL" && elapsed < 120 && calls.length < missing)
			return;
		if (!play.penalty) continue;
		const { playerId, reason, minutes } = play.penalty;
		if (!minutes || !play.timeRemaining || elapsed < 0) return;
		if (elapsed >= minutes * 60) continue;
		const offender = detail.roster.find(
			(p) => p.id === playerId && p.teamId === game[side].id,
		);
		if (
			minutes !== 2 ||
			!reason ||
			play.owner !== side ||
			!offender ||
			short.players.some((p) => p.id === playerId) ||
			calls.some((p) => p.name === offender.name)
		)
			return;
		calls.unshift({ name: offender.name, reason, minutes });
	}
	if (calls.length === missing) short.penalties = calls;
}

export function lineup(
	game: Game,
	detail: GameDetail,
	reports: IceReports | undefined,
	index: number | null,
): IceLineup {
	const unavailable: IceLineup = {
		mode: "unavailable",
		away: { players: [], penalties: [] },
		home: { players: [], penalties: [] },
	};
	if (
		detail.game_id !== game.game_id ||
		!detail.roster?.length ||
		game.home.id === game.away.id ||
		!game.away.id ||
		!game.home.id
	)
		return unavailable;
	const data = reports?.gameId === game.game_id ? reports : undefined;
	const play = index == null ? undefined : detail.trajectory[index];
	const row = play && data && selectRow(game, detail, data, play);
	if (index != null && !row) return unavailable;
	const players = new Map<number, IcePlayer>();
	const roster: Record<Side, IcePlayer[]> = { away: [], home: [] };
	for (const spot of detail.roster) {
		const p = player(spot);
		if (players.has(p.id)) return unavailable;
		players.set(p.id, p);
		if (spot.teamId === game.away.id) roster.away.push(p);
		if (spot.teamId === game.home.id) roster.home.push(p);
	}
	const team = (side: Side) =>
		row && play ? onIce(roster[side], row[side], play, side) : roster[side];
	const away = team("away");
	const home = team("home");
	if (!away?.length || !home?.length) return unavailable;
	if (play) {
		const ids = new Set([...away, ...home].map((p) => p.id));
		for (const id of [
			play.shooterId,
			play.goalieId,
			play.winnerId,
			play.loserId,
			play.hitterId,
			play.playerId,
		])
			if (id && !ids.has(id)) return unavailable;
	}
	const last = index ?? detail.trajectory.length - 1;
	let seconds = 0;
	for (let i = 0; i <= last; i++) {
		const event = detail.trajectory[i];
		count(players, event, i === index);
		if (event.period_type !== "SO") seconds = event.seconds_elapsed;
	}
	// A final feed may stop short of the horn. Use the complete shift
	// totals in that case, but don't let a live box run ahead of the feed.
	const end = (side: Side) =>
		!play && isFinal(game)
			? Math.max(seconds, data?.[side]?.through ?? 0)
			: seconds;
	if (
		!applyIceTimes(away, data?.away, end("away"), play) ||
		!applyIceTimes(home, data?.home, end("home"), play)
	)
		return unavailable;
	const result: IceLineup = {
		mode: play ? "play" : "box",
		away: { players: away, penalties: [] },
		home: { players: home, penalties: [] },
	};
	if (index != null) penalties(game, detail, index, result);
	return result;
}
