"""PII removal tests: contact fields never survive ingestion."""

from __future__ import annotations

import pytest
from dawasaathi_data.errors import SchemaDriftError
from dawasaathi_data.pii import (
    contains_contact_text,
    drop_pii,
    find_pii_keys,
    is_pii_key,
    scrub_free_text,
)

BASE_ROW: dict[str, object] = {
    "id": 1,
    "storeCode": "PMBJK00001",
    "pinCode": 110001,
    "stateId": 7,
    "districtId": 1,
    "stateName": "Delhi",
    "districtName": "New Delhi",
    "kendraAddress": "Shop 1",
    "createdDate": None,
    "updatedDate": None,
    "status": 1,
    "latitude": "28.6",
    "longitude": "77.2",
}


def test_drop_pii_removes_contact_fields(raw_kendras: list[dict[str, object]]) -> None:
    for row in raw_kendras:
        cleaned = drop_pii(row)
        assert "contactPerson" not in cleaned
        assert "contactNumber" not in cleaned
        assert "Test Person" not in cleaned.values()
        assert "0000000000" not in cleaned.values()


@pytest.mark.parametrize(
    "key", ["contactPerson", "contactNumber", "ownerPhone", "MobileNo", "emailId", "altContact"]
)
def test_drop_pii_removes_any_contact_like_key(key: str) -> None:
    cleaned = drop_pii({**BASE_ROW, key: "secret"})
    assert key not in cleaned
    assert "secret" not in cleaned.values()


@pytest.mark.parametrize("key", ["serialNo", "applicationId"])
def test_drop_pii_drops_known_unused_fields(key: str) -> None:
    assert key not in drop_pii({**BASE_ROW, key: None})


def test_drop_pii_keeps_allowlisted_fields() -> None:
    assert dict(drop_pii(BASE_ROW)) == BASE_ROW


@pytest.mark.parametrize("key", ["ownerName", "gstNumber", "aadhaar"])
def test_drop_pii_rejects_unknown_keys(key: str) -> None:
    with pytest.raises(SchemaDriftError, match=key):
        drop_pii({**BASE_ROW, key: "x"})


@pytest.mark.parametrize(
    ("key", "expected"),
    [
        ("contactPerson", True),
        ("PHONE", True),
        ("e_mail", False),
        ("email", True),
        ("pinCode", False),
    ],
)
def test_is_pii_key(key: str, expected: bool) -> None:
    assert is_pii_key(key) is expected


def test_find_pii_keys() -> None:
    assert find_pii_keys([BASE_ROW]) == set()
    assert find_pii_keys([BASE_ROW, {"contactNumber": "1"}]) == {"contactNumber"}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Shop 1, Near Bus Stand 9876543210", "Shop 1, Near Bus Stand [contact removed]"),
        ("Shop 1 Mob +91 98765 43210, Main Road", "Shop 1 Mob [contact removed], Main Road"),
        ("Shop 1 Ph 0120-2345678 Sector 5", "Shop 1 Ph [contact removed] Sector 5"),
        ("Shop 1 mail test.shop@example.com", "Shop 1 mail [contact removed]"),
        ("Opp Telephone Exchange, PIN 110001", "Opp Telephone Exchange, PIN 110001"),
        ("Plot 12345, Sector 62", "Plot 12345, Sector 62"),
    ],
)
def test_scrub_free_text(text: str, expected: str) -> None:
    assert scrub_free_text(text) == expected


def test_drop_pii_scrubs_address() -> None:
    cleaned = drop_pii({**BASE_ROW, "kendraAddress": "Shop 1, call 9876543210"})
    assert cleaned["kendraAddress"] == "Shop 1, call [contact removed]"


def test_find_pii_keys_flags_contact_text_in_address() -> None:
    assert find_pii_keys([{**BASE_ROW, "kendraAddress": "a@b.co"}]) == {
        "kendraAddress:contact_text"
    }


@pytest.mark.parametrize(
    "text",
    [
        "Mob 987-654-3210",
        "Mob 987 654 3210",
        "Mob 9876 543 210",
        "Mob 98765.43210",
        "Tel 01202345678",
        "Tel 0120 234 5678",
        "Call +91-98765-43210",
        "Call 919876543210",
        "Mail abc[at]gmail[dot]com",
        "Mail abc @ gmail.com",
        "Mail abc(at)gmail(dot)com",
        "Mail ABC{AT}GMAIL{DOT}COM",
    ],
)
def test_scrub_widened_contact_shapes(text: str) -> None:
    scrubbed = scrub_free_text(text)
    assert "[contact removed]" in scrubbed
    assert not contains_contact_text(scrubbed)


@pytest.mark.parametrize(
    "text",
    [
        "Plot 12345, Sector 62",
        "PIN 110001",
        "Shop No. 12/345",
        "Ward 4 Holding 2015-16",
        "Lat 28.6315 Lng 77.2167",
        "Property No D01234567890, Link Road",
        "M.No B01234567891, Sr No.06",
        "KH.no.12/34/56 78-90, Extn",
        "MILKAT NO. 812/3456/789",
        "Prop No 7-1-234/5-6-789 Shop No 3",
    ],
)
def test_scrub_keeps_non_phone_numbers(text: str) -> None:
    assert scrub_free_text(text) == text
    assert not contains_contact_text(text)
