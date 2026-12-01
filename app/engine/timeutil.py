"""Local civil time -> UT conversion with historical time-zone handling.

Uses the IANA tz database (Python zoneinfo + tzdata). The IANA database is
authoritative from 1970; earlier records are best-effort and cannot capture
every regional convention (e.g. Bombay Time used in western India until 1955,
war time, local mean time). Users can therefore override the UTC offset.
"""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError, available_timezones

_TZ_NAMES = None


def valid_tz(name: str) -> bool:
    global _TZ_NAMES
    if _TZ_NAMES is None:
        _TZ_NAMES = available_timezones()
    return name in _TZ_NAMES


@dataclass
class ResolvedTime:
    utc: dt.datetime
    offset_hours: float
    tz_name: str
    source: str  # "tzdb" | "manual-offset"
    warnings: list = field(default_factory=list)

    def as_dict(self):
        return {"utc": self.utc.strftime("%Y-%m-%d %H:%M:%S UTC"),
                "offset_hours": self.offset_hours,
                "offset_label": fmt_offset(self.offset_hours),
                "tz_name": self.tz_name, "source": self.source,
                "warnings": list(self.warnings)}


def fmt_offset(hours: float) -> str:
    sign = "+" if hours >= 0 else "-"
    total = round(abs(hours) * 60)
    return f"UTC{sign}{total // 60:02d}:{total % 60:02d}"


def resolve_local_time(date: dt.date, time: dt.time, tz_name: str,
                       manual_offset_hours: float | None = None) -> ResolvedTime:
    naive = dt.datetime.combine(date, time)
    warnings = []
    if manual_offset_hours is not None:
        if not -14 <= manual_offset_hours <= 14:
            raise ValueError("UTC offset must be between -14 and +14 hours")
        utc = naive - dt.timedelta(hours=manual_offset_hours)
        return ResolvedTime(utc, manual_offset_hours, tz_name, "manual-offset",
                            ["Using the manually entered UTC offset instead of the time-zone database."])
    try:
        tz = ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError("Unknown time zone") from exc

    a = naive.replace(tzinfo=tz, fold=0)
    b = naive.replace(tzinfo=tz, fold=1)
    off_a, off_b = a.utcoffset(), b.utcoffset()
    utc_a = a.astimezone(dt.timezone.utc)
    roundtrip = utc_a.astimezone(tz).replace(tzinfo=None)
    if roundtrip != naive:
        warnings.append(
            "This local time does not exist (clocks jumped forward, e.g. DST start). "
            f"Interpreted using the pre-transition offset {fmt_offset(off_a.total_seconds() / 3600)}. "
            "Please verify the recorded time.")
    elif off_a != off_b:
        warnings.append(
            "This local time occurred twice (clocks went back, e.g. DST end). "
            f"Using the first occurrence ({fmt_offset(off_a.total_seconds() / 3600)}); "
            f"the second would be {fmt_offset(off_b.total_seconds() / 3600)}. Override the offset if needed.")
    if date.year < 1970:
        warnings.append(
            "Time-zone history before 1970 is best-effort in the IANA database. Verify the offset "
            "(war time, local mean time, regional times such as Bombay Time) and override it if needed.")
    if a.dst():
        warnings.append(f"Daylight/war time was in effect ({a.tzname()}).")
    return ResolvedTime(utc_a.replace(tzinfo=None), off_a.total_seconds() / 3600, tz_name, "tzdb", warnings)
