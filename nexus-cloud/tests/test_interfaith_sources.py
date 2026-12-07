import asyncio

import interfaith_sources


def test_catalogue_covers_distinct_traditions_without_flattening_them():
    rows = asyncio.run(interfaith_sources.list_traditions())["traditions"]
    ids = {row["id"] for row in rows}
    assert {
        "islam", "christianity", "judaism", "hinduism", "buddhism",
        "sikhism", "jainism", "bahai", "zoroastrianism", "daoism",
        "confucianism", "shinto", "indigenous",
    } <= ids
    assert len(ids) == len(rows)
    assert all(row["families"] and row["primary_text_families"] and row["handling"] for row in rows)


def test_provider_catalogue_never_claims_unimplemented_scripture_retrieval():
    status = asyncio.run(interfaith_sources.status())
    assert status["scripture_retrieval"] == "not_yet_integrated"
    assert status["interpretive_authority"] == "none"
    sources = asyncio.run(interfaith_sources.list_sources())["sources"]
    assert {source["id"] for source in sources} == {"quran-foundation", "api-bible", "sefaria"}
    assert all(source["status"] != "connected" for source in sources)


def test_catalogue_responses_are_defensive_copies():
    first = asyncio.run(interfaith_sources.list_traditions())
    first["traditions"][0]["name"] = "tampered"
    second = asyncio.run(interfaith_sources.list_traditions())
    assert second["traditions"][0]["name"] == "Islam"
