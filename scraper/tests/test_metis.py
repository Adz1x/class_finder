"""Tests for the UTM Classroom Space Database parser."""

from __future__ import annotations

import datetime as dt

import copy
import json

import pytest

from uoft_scraper.metis import load_known_rooms, parse_metis


def test_weekday_is_derived_from_the_iso_date(metis_sample):
    """No hard-coded date-to-weekday table: 2026-09-30 is a Wednesday."""
    snapshot = parse_metis(metis_sample)

    assert snapshot.days[3] == "2026-09-30"  # Wednesday
    assert snapshot.days[4] == "2026-10-01"  # Thursday
    assert dt.date.fromisoformat(snapshot.days[3]).isoweekday() == 3


def test_the_thirteenth_hour_is_reported_as_missing(metis_sample):
    """The Metis form has no 13:00 row, so 13:00 occupancy is unknown."""
    snapshot = parse_metis(metis_sample)

    assert snapshot.hours_missing == (13,)


def test_missing_hours_are_not_claimed_to_be_free(metis_sample):
    snapshot = parse_metis(metis_sample)

    for room in snapshot.rooms:
        for day, hours in room.occupancy.items():
            assert 13 not in hours, "13:00 must be absent, not 'free'"
            assert room.hours_missing == (13,)


def test_rooms_absent_from_an_hour_are_booked(metis_sample):
    """A room listed for an hour is free; a room not listed is booked."""
    snapshot = parse_metis(metis_sample)

    raw = metis_sample["byDateAndHour"]
    iso = "2026-09-30"
    listed = {row[4].strip().upper() for row in raw[iso]["10"]}
    assert listed, "fixture should list rooms for Wednesday 10:00"

    for room in snapshot.rooms:
        busy = room.occupancy[3][10]
        assert busy is (room.room not in listed)


def test_room_inventory_is_complete(metis_sample):
    snapshot = parse_metis(metis_sample)

    assert len(snapshot.rooms) == 65
    assert all(room.capacity for room in snapshot.rooms)
    assert {room.building for room in snapshot.rooms} == {"MN", "IB", "DH", "CC", "DV", "KN"}


def test_snapshot_week_is_reported(metis_sample):
    snapshot = parse_metis(metis_sample)

    assert snapshot.week_start == "2026-09-30"
    assert snapshot.week_end == "2026-10-01"


def test_rooms_serialise_with_string_keys(metis_sample):
    snapshot = parse_metis(metis_sample)
    payload = snapshot.rooms[0].to_json()

    assert all(isinstance(day, str) for day in payload["occupancy"])
    assert all(isinstance(hour, str) for hours in payload["occupancy"].values() for hour in hours)


# --- A room that is booked all week is not listed, but is still a room -----


def _without_room(raw: dict, room: str) -> dict:
    """The capture of a week in which `room` is booked in every hour."""
    trimmed = copy.deepcopy(raw)
    for hours in trimmed["byDateAndHour"].values():
        for hour, rows in hours.items():
            hours[hour] = [row for row in rows if len(row) < 5 or row[4].strip().upper() != room]
    return trimmed


def _a_room_listed_in_the_sample(metis_sample) -> str:
    return parse_metis(metis_sample).rooms[0].room


def test_a_room_seen_last_week_and_absent_this_week_stays_as_booked(metis_sample):
    last_week = parse_metis(metis_sample)
    gone = _a_room_listed_in_the_sample(metis_sample)
    this_week = parse_metis(_without_room(metis_sample, gone), known_rooms=last_week.rooms)

    # Without the known rooms the room disappears: the bug being fixed.
    assert gone not in {r.room for r in parse_metis(_without_room(metis_sample, gone)).rooms}

    kept = {r.room: r for r in this_week.rooms}
    assert set(kept) == {r.room for r in last_week.rooms}
    room = kept[gone]
    original = next(r for r in last_week.rooms if r.room == gone)
    assert (room.capacity, room.building, room.building_name) == (
        original.capacity,
        original.building,
        original.building_name,
    )
    assert room.occupancy, "the room carries the week's published hours"
    assert all(busy is True for hours in room.occupancy.values() for busy in hours.values())


def test_a_known_room_is_never_free_unless_this_week_lists_it_free(metis_sample):
    last_week = parse_metis(metis_sample)
    gone = _a_room_listed_in_the_sample(metis_sample)
    this_week = parse_metis(_without_room(metis_sample, gone), known_rooms=last_week.rooms)

    # A room this week does list keeps what this week says, not last week's.
    for room in this_week.rooms:
        if room.room == gone:
            continue
        fresh = next(r for r in parse_metis(_without_room(metis_sample, gone)).rooms if r.room == room.room)
        assert room.occupancy == fresh.occupancy


def test_a_room_new_this_week_is_added(metis_sample):
    last_week = parse_metis(_without_room(metis_sample, "IB 379"))
    assert "IB 379" not in {r.room for r in last_week.rooms}

    this_week = parse_metis(metis_sample, known_rooms=last_week.rooms)

    assert len(this_week.rooms) == 65
    assert "IB 379" in {r.room for r in this_week.rooms}


def test_an_hour_the_source_did_not_publish_stays_unpublished(metis_sample):
    last_week = parse_metis(metis_sample)
    gone = _a_room_listed_in_the_sample(metis_sample)
    this_week = parse_metis(_without_room(metis_sample, gone), known_rooms=last_week.rooms)

    assert this_week.hours_missing == (13,)
    for room in this_week.rooms:
        assert room.hours_missing == (13,)
        assert all(13 not in hours for hours in room.occupancy.values())
    kept = next(r for r in this_week.rooms if r.room == gone)
    # Only the days and hours the capture carries; nothing is back-filled.
    assert set(kept.occupancy) == set(this_week.days)


def test_known_rooms_survive_the_json_round_trip(metis_sample, tmp_path):
    last_week = parse_metis(metis_sample)
    path = tmp_path / "UTM.json"
    path.write_text(
        json.dumps({"campus": "UTM", "rooms": [r.to_json() for r in last_week.rooms]}),
        encoding="utf-8",
    )

    assert load_known_rooms(path, tmp_path / "missing.json") == last_week.rooms


def test_another_campuss_rooms_file_is_never_taken_as_known(tmp_path):
    path = tmp_path / "UTSG.json"
    path.write_text(json.dumps({"campus": "UTSG", "rooms": []}), encoding="utf-8")

    with pytest.raises(ValueError):
        load_known_rooms(path)


@pytest.mark.parametrize("row", [["", "", "", "Maanjiwe", "MN 2100"], ["", "", "", "Maanjiwe", "MN2100", "30", ""]])
def test_an_unreadable_row_is_an_error_not_a_booked_room(row):
    with pytest.raises(ValueError, match="Metis row for 2026-10-19 09:00"):
        parse_metis({"byDateAndHour": {"2026-10-19": {"09": [row]}}})


def test_a_no_rooms_available_row_is_an_hour_with_nothing_free():
    raw = {"byDateAndHour": {"2026-10-19": {
        "08": ["No rooms available. Please see 'More resources'"],
        "09": [["No rooms available"]],
        "10": [["", "", "", "Maanjiwe", "MN 2100", "30", ""]],
    }}}
    assert [room.room for room in parse_metis(raw).rooms] == ["MN 2100"]
