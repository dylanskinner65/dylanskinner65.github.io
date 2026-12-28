export interface Team {
	id: number;
	name: string;
	abbrev: string;
	logo: string;
	darkLogo: string | null;
	score: number;
}

export interface Game {
	venue: string | null;
	clock: {
		timeRemaining?: string;
		secondsRemaining?: number;
		running?: boolean;
		inIntermission?: boolean;
	} | null;

	game_id: number;
	start_time: string;
	status: string;
	period: number;
	period_type: string;
	home: Team;
	away: Team;
}

export type NhlEventType =
	| "GOAL"
	| "SHOT-ON-GOAL"
	| "BLOCKED-SHOT"
	| "TAKEAWAY"
	| "GIVEAWAY"
	| "FACEOFF"
	| "PENALTY"
	| "DELAYED-PENALTY"
	| "HIT"
	| "MISSED-SHOT"
	| "PERIOD-START"
	| "PERIOD-END"
	| "GAME-END"
	| "STOPPAGE"
	| "UNKNOWN";

export interface Prediction {
	id: string;
	prediction_stage: "pregame" | "closing" | "in_game";
	predicted_at: string | null;
	home_win_probability: number;
	away_win_probability: number;
	event_count: number;
	event_id?: number | null;
	prediction_source?: string | null;
	odds_id?: number | null;
	/** Older rows can be missing it. Read it through `knownVersion`. */
	model_version: string | null;
}

export interface PlayEvent {
	eventOwnerTeamId: number | null;
	owner: "home" | "away" | null;
	shootingTeamId: number | null;
	blockingTeamId: number | null;
	blockerId: number | null;
	goalieId: number | null;
	hitterId: number | null;
	winnerId: number | null;
	loserId: number | null;
	playerId: number | null;
	penalty: {
		playerId: number | null;
		minutes: number | null;
		reason: string | null;
	} | null;
	shooterId: number | null;
	shooterName: string | null;
	scorerId: number | null;
	scorerName: string | null;
	scorerLastName: string | null;
	situationCode: string | null;
	assists: { id: number; name: string | null }[];
	shotType: string | null;
	xCoord: number | null;
	yCoord: number | null;
	homeTeamDefendingSide: "left" | "right" | null;
	period_type: string;
	timeInPeriod: string | null;
	timeRemaining: string | null;
	prediction: Prediction | null;
	probabilityState: "snapshot" | "carried" | "missing";
	alignment: "event_id" | "event_count" | "pregame" | null;
	/** Number of plays since the last snapshot, inclusive of this snapshot. */
	snapshotSpan: number | null;
	eventId: number;
	periodSeconds: number;
	seconds_elapsed: number;
	seconds_remaining: number;
	period: number;
	event_type: NhlEventType;
	description: string;
	home_score: number;
	away_score: number;
	home_win_prob: number | null;
}

export interface RosterPlayer {
	id: number;
	teamId: number;
	name: string;
	number: number | null;
	position: string;
	headshot: string | null;
}

export interface GameDetail {
	game_id: number;
	roster: RosterPlayer[];
	pregame: Prediction | null;
	closing: Prediction | null;
	trajectory: PlayEvent[];
}

export interface GameOdds {
	is_placeholder?: boolean | null;
	id: number;
	captured_at: string | null;
	bookmaker: string;
	home_moneyline: number;
	away_moneyline: number;
	over_under: number | null;
	is_closing: boolean;
}

export interface AggregatedStats {
	goals: number;
	shots: number;
	blocked: number;
	takeaways: number;
	giveaways: number;
	faceoffs: number;
	penalties: number;
	hits: number;
	missed: number;
}

export interface DualTeamStats {
	home: AggregatedStats;
	away: AggregatedStats;
}
