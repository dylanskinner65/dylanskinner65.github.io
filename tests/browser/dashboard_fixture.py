"""Made-up games, forecasts and scores for dashboard_charts.py.

Every number comes from a fixed seed, so a run always draws the same charts. The
teams are real because the page looks up their colours. The players and results
are invented. Nothing here talks to a database.
"""

import json
import math
import random
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit

HOST = "fixture.test"
NOW = "2026-12-08T03:30:00Z"
# Makes the newest forecasts. The performance results only cover "example".
UNSCORED = "example-2+form1"
# Each has scores in only one of the two performance reports.
CHECKPOINTS_ONLY, DAILY_ONLY = "checkpoints-only", "daily-only"
AWAY = {"id": 15, "abbrev": "WSH", "name": "Washington Capitals"}
HOME = {"id": 23, "abbrev": "VAN", "name": "Vancouver Canucks"}
GAMES = {
    # Ends in regulation, with an estimate on every play.
    "final": "2026020901",
    # Estimates start late, so the first goal has none. Overtime decides it.
    "overtime": "2026020902",
    "shootout": "2026020903",
    # The second period is under way.
    "live": "2026020904",
    # Two days away, with nine daily forecasts and a gap.
    "scheduled": "2026020905",
}
STARTS = {
    "final": "2026-12-07T00:00:00Z",
    "overtime": "2026-12-07T00:30:00Z",
    "shootout": "2026-12-07T03:00:00Z",
    "live": "2026-12-08T02:30:00Z",
    "scheduled": "2026-12-10T03:00:00Z",
}
PERIODS = {"final": 3, "overtime": 4, "shootout": 5, "live": 2, "scheduled": 0}
# (period, seconds played, side, estimated?)
GOALS = {
    "final": [(1, 236, "away"), (1, 871, "home"), (2, 640, "away"), (3, 201, "home"), (3, 760, "away"), (3, 1121, "away")],
    "overtime": [(1, 150, "home"), (2, 333, "away"), (2, 900, "home"), (3, 1010, "away"), (4, 141, "home")],
    "shootout": [(1, 700, "away"), (3, 600, "home")],
    "live": [(1, 411, "away"), (2, 95, "home"), (2, 505, "away")],
}


def path(kind, query=""):
    return f"/live-nhl/game/{GAMES[kind]}/wsh-van{query}"


def clock(seconds):
    return f"{seconds // 60:02}:{seconds % 60:02}"


def plays(kind):
    rng = random.Random(f"plays {kind}")
    out, score, event = [], {"away": 0, "home": 0}, 10
    team = {"away": AWAY["id"], "home": HOME["id"]}

    def add(period, seconds, name, **details):
        nonlocal event
        event += 1
        length = 300 if period == 4 else 1200
        shootout = period == 5
        out.append(
            {
                "eventId": event,
                "typeDescKey": name,
                "periodDescriptor": {"number": period, "periodType": "SO" if shootout else "OT" if period == 4 else "REG"},
                "timeInPeriod": clock(0 if shootout else seconds),
                "timeRemaining": clock(0 if shootout else length - seconds),
                "homeTeamDefendingSide": "left" if period % 2 else "right",
                "situationCode": "1551",
                "details": details,
            }
        )

    def shot(period, side):
        # The home team attacks right in odd periods.
        end = 1 if (side == "home") == (period % 2 == 1) else -1
        return {
            "eventOwnerTeamId": team[side],
            "xCoord": end * rng.randint(38, 86),
            "yCoord": rng.randint(-30, 30),
            "shotType": rng.choice(["wrist", "snap", "slap", "tip-in", "backhand"]),
        }

    for period in range(1, min(PERIODS[kind], 4) + 1):
        length = 300 if period == 4 else 1200
        goals = {s: side for p, s, side in GOALS[kind] if p == period}
        stop = 640 if kind == "live" and period == 2 else max(goals) if period == 4 and goals else length
        times = sorted(rng.sample(range(1, stop), min(stop // 22, 54)) + list(goals))
        add(period, 0, "period-start")
        add(period, 0, "faceoff", eventOwnerTeamId=team["home"], xCoord=0, yCoord=0)
        for seconds in times:
            if seconds in goals:
                side = goals[seconds]
                score[side] += 1
                add(period, seconds, "goal", **shot(period, side), scoringPlayerId=100 + team[side], assist1PlayerId=200 + team[side], awayScore=score["away"], homeScore=score["home"])
                # The faceoff after a goal shares its clock.
                if seconds != stop or period != 4:
                    add(period, seconds, "faceoff", eventOwnerTeamId=team[side], xCoord=0, yCoord=0)
                continue
            side = rng.choice(["away", "home"])
            name = rng.choice(["shot-on-goal"] * 4 + ["hit", "hit", "missed-shot", "blocked-shot", "takeaway", "giveaway", "faceoff", "penalty"])
            if name in ("shot-on-goal", "missed-shot", "blocked-shot"):
                extra = {"blockingPlayerId": 100 + team["home" if side == "away" else "away"]} if name == "blocked-shot" else {}
                add(period, seconds, name, **shot(period, side), shootingPlayerId=rng.choice([100, 200]) + team[side], **extra)
            else:
                add(period, seconds, name, eventOwnerTeamId=team[side])
        if kind == "live" and period == 2:
            return out, score
        if not (period == 4 and goals):
            add(period, length, "period-end")
    if kind == "shootout":
        for i in range(6):
            side = "away" if i % 2 == 0 else "home"
            add(5, 0, "goal" if i in (0, 4) else "missed-shot", **shot(5, side), scoringPlayerId=100 + team[side])
        score["away"] += 1
    last = out[-1]["periodDescriptor"]["number"]
    add(last, 300 if last == 4 else 1200, "game-end")
    return out, score


def predictions(kind, feed):
    rng = random.Random(f"odds {kind}")
    start = datetime.fromisoformat(STARTS[kind])
    row = lambda count, away, stage, at: {
        "id": f"{kind}-{count:04}",
        "game_id": GAMES[kind],
        "prediction_stage": stage,
        "prediction_source": "live",
        "predicted_at": at.isoformat(),
        "event_count": count,
        "event_id": feed[count - 1]["eventId"] if count else None,
        "away_win_probability": away,
        "home_win_probability": 1 - away,
        "model_version": "example",
        "odds_id": None,
    }
    late = kind == "overtime"
    rows = [] if late else [row(0, 0.54, "pregame", start - timedelta(hours=5))]
    away = home = 0
    drift = 0.0
    for i, play in enumerate(feed):
        details = play["details"]
        away, home = details.get("awayScore", away), details.get("homeScore", home)
        period = play["periodDescriptor"]["number"]
        # The late one also skips the goal in the first period entirely.
        if period > 4 or play["typeDescKey"] == "game-end" or (late and period == 1):
            continue
        minutes, seconds = map(int, play["timeInPeriod"].split(":"))
        played = min(3600, (period - 1) * 1200 + minutes * 60 + seconds)
        drift = 0.97 * drift + rng.uniform(-0.07, 0.07)
        edge = (away - home) * (0.7 + 2.6 * (played / 3600) ** 3) + drift + 0.12
        rows.append(row(i + 1, round(1 / (1 + math.exp(-edge)), 4), "in_game", start + timedelta(seconds=played * 2 + i)))
    return rows


def forecasts(kind):
    """Ten days with two missing. The first has no version, and a model with no
    scores yet makes the last two. The first two had an earlier start. One row
    writes the start with another offset."""
    start = datetime.fromisoformat(STARTS[kind])
    last = min(start, datetime.fromisoformat(NOW)).date() - timedelta(days=0 if kind == "scheduled" else 1)
    values = [(9, 0.47), (8, 0.48), (7, 0.515), (6, 0.50), (5, 0.535), (2, 0.56), (1, 0.545), (0, 0.583)]
    team = {"wins": 14, "losses": 9, "ot_losses": 3, "last_five": ["W", "L", "W", "W", "L"], "rolling_games": 10, "rolling_win_pct": 0.6, "rolling_goal_diff": 0.4, "as_of": str(last - timedelta(days=1))}
    return [
        {
            "game_id": GAMES[kind],
            "forecast_date": str(last - timedelta(days=ago)),
            "predicted_at": f"{last - timedelta(days=ago)}T12:00:00Z",
            "scheduled_start": (start - timedelta(days=1)).isoformat() if ago > 7 and kind == "scheduled" else start.astimezone(timezone(timedelta(hours=-5))).isoformat() if ago == 6 else STARTS[kind],
            "model_version": None if ago == 9 else UNSCORED if ago < 2 else "example",
            "away_win_probability": value,
            "home_win_probability": 1 - value,
            "feature_snapshot": {"home": team, "away": {**team, "wins": 17}},
        }
        for ago, value in values
    ]


def fields(kind):
    logo = lambda t, theme: f"https://assets.nhle.com/logos/nhl/svg/{t['abbrev']}_{theme}.svg"
    team = lambda t: {"id": t["id"], "abbrev": t["abbrev"], "logo": logo(t, "light"), "darkLogo": logo(t, "dark")}
    return {"awayTeam": team(AWAY), "homeTeam": team(HOME), "venue": {"default": "Example Arena"}}


def game(kind):
    feed, score = plays(kind) if PERIODS[kind] else ([], {"away": None, "home": None})
    status = "live" if kind == "live" else "final" if feed else "scheduled"
    row = {
        "id": GAMES[kind],
        "game_date": STARTS[kind],
        "status": status,
        "away_team": AWAY["name"],
        "home_team": HOME["name"],
        "away_score": score["away"],
        "home_score": score["home"],
    }
    return row, feed


def snapshot(kind):
    row, feed = game(kind)
    period = feed[-1]["periodDescriptor"] if feed else None
    live = {"timeRemaining": feed[-1]["timeRemaining"], "secondsRemaining": 560, "running": True, "inIntermission": False} if kind == "live" else None
    spot = lambda t, base, first, last: {"playerId": base + t["id"], "teamId": t["id"], "sweaterNumber": base // 100 + 7, "positionCode": "C", "firstName": {"default": first}, "lastName": {"default": last}}
    play_by_play = {
        "id": int(GAMES[kind]),
        "gameType": 2,
        "clock": live,
        "periodDescriptor": period,
        "rosterSpots": [spot(AWAY, 100, "Avery", "Stone"), spot(AWAY, 200, "Jules", "Frost"), spot(HOME, 100, "Robin", "Vale"), spot(HOME, 200, "Sasha", "Reed")],
        "plays": feed,
        **fields(kind),
    }
    return {
        "game": {**row, "schedule_fields": fields(kind)},
        "clock": live,
        "history_revision": "1",
        "prediction_revision": "1",
        "odds_revision": "1",
        "predictions_mode": "replace",
        "predictions": predictions(kind, feed) if feed else [],
        "play_by_play": play_by_play if feed else None,
        "odds": [],
    }


def wilson(k, n):
    p, z = k / n, 1.96
    mid, half = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return max(0, (mid - half) / (1 + z * z / n)), min(1, (mid + half) / (1 + z * z / n))


def scores(n, accuracy, brier):
    low, high = wilson(round(n * accuracy), n)
    return {"n": n, "accuracy": round(n * accuracy) / n, "accuracy_low": low, "accuracy_high": high, "brier": brier, "log_loss": brier * 2.8}


def calibration(sizes):
    bins = []
    for i, n in enumerate(sizes):
        if not n:
            continue
        predicted = (i + 0.5) / 10
        won = round(n * min(1, max(0, predicted + (-1) ** i * 0.04)))
        low, high = wilson(won, n)
        bins.append({"bin": i, "n": n, "predicted": predicted, "observed": won / n, "low": low, "high": high})
    return bins


def performance():
    months = {"all": [4, 12, 38, 71, 96, 84, 52, 21, 6, 0], "2026-10": [0, 4, 12, 30, 40, 34, 20, 8, 2, 0], "2026-11": [2, 6, 20, 35, 48, 42, 26, 10, 3, 0], "2026-12": [0, 0, 2, 4, 8, 6, 4, 2, 0, 0]}
    rows = []
    for month, sizes in months.items():
        n = sum(sizes)
        for checkpoint, accuracy in (("pregame", 0.59), ("closing", 0.61), ("late_5", 0.88)):
            rows.append(
                {
                    "model_version": "example",
                    "checkpoint": checkpoint,
                    "month": month,
                    "updated_at": "2026-12-07T10:00:00Z",
                    "model": scores(n, accuracy, 0.236),
                    "baseline": scores(n, 0.53, 0.249),
                    "paired_model": scores(n // 2 or 1, accuracy, 0.235),
                    "bookmaker": scores(n // 2 or 1, 0.6, 0.234),
                    "calibration": calibration(sizes),
                }
            )
    return rows + [r | {"model_version": CHECKPOINTS_ONLY} for r in rows if r["month"] == "all"]


def horizons():
    rows = []
    for i, (horizon, share) in enumerate((("30d", 0.2), ("14d", 0.4), ("7d", 0.6), ("3d", 0.8), ("1d", 0.9), ("pregame", 1), ("closing", 1))):
        sizes = [round(v * share) for v in (4, 12, 38, 71, 96, 84, 52, 21, 6, 0)]
        n = sum(sizes)
        half = [v // 2 for v in sizes]
        paired = horizon != "closing"
        rows.append(
            {
                "model_version": "example",
                "horizon": horizon,
                "updated_at": "2026-12-07T10:00:00Z",
                "model": scores(n, 0.55 + i * 0.01, 0.245 - i * 0.002),
                "calibration": calibration(sizes),
                "paired_model": scores(sum(half), 0.55 + i * 0.01, 0.245) if paired else None,
                "paired_closing": scores(sum(half), 0.61, 0.234) if paired else None,
                "paired_model_calibration": calibration(half) if paired else None,
                "paired_closing_calibration": calibration(half) if paired else None,
            }
        )
    alone = {"paired_model": None, "paired_closing": None, "paired_model_calibration": None, "paired_closing_calibration": None}
    # The page doesn't know this horizon yet, so it has nothing to show for it.
    return rows + [rows[4] | alone | {"model_version": DAILY_ONLY}, rows[4] | alone | {"model_version": CHECKPOINTS_ONLY, "horizon": "2d"}]


def answer(route):
    """Stands in for the database. It only reads, and an unknown call fails."""
    request = route.request
    headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-expose-headers": "Content-Range",
    }
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=headers)
    url = urlsplit(request.url)
    name = url.path.rsplit("/", 1)[-1]
    body = json.loads(request.post_data or "{}") if request.method == "POST" else parse_qs(url.query)
    kind = next((k for k, v in GAMES.items() if v == body.get("p_game_id")), None)
    if name == "nhl_game_snapshot":
        result = snapshot(kind) if kind else None
    elif name == "nhl_forecasts":
        result = forecasts(kind) if kind else []
    elif name == "nhl_schedule":
        rows = [game(k)[0] | fields(k) for k in GAMES if body["p_start"] <= STARTS[k] <= body["p_end"]]
        result = [r | {"clock": None, "periodDescriptor": None, "lastPeriod": None} for r in rows]
    elif name in ("nhl_calendar", "nhl_nearby_dates"):
        result = []
    elif name == "nhl_forecast_performance":
        result = horizons()
    elif name == "prediction_performance":
        result = performance()
        headers["content-range"] = f"0-{len(result) - 1}/{len(result)}"
    else:
        return route.fulfill(status=404, json={"code": "fixture", "message": name}, headers=headers)
    return route.fulfill(json=result, headers=headers)
