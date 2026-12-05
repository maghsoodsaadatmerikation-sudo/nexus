"""Read-only, provenance-first catalogue for NEXUS interfaith research.

This module deliberately exposes source metadata only. It does not claim that
scripture text retrieval, interpretation, religious rulings, or any provider
integration is live. Text adapters must be separately reviewed and tested.
"""
from __future__ import annotations

from copy import deepcopy
from fastapi import FastAPI, APIRouter

router = APIRouter(prefix="/faith-api/v1", tags=["faith and traditions"])

TRADITIONS = [
    {
        "id": "islam",
        "name": "Islam",
        "families": ["Sunni", "Shia", "Ibadi", "Sufi traditions", "other schools"],
        "primary_text_families": ["Qur'an", "Hadith collections", "Tafsir", "Fiqh and Usul"],
        "handling": "Keep Qur'an text, translation, tafsir, hadith grading, and juristic opinion distinct. Record school, collection, edition, narrator chain, and grading authority where applicable.",
        "sources": ["quran-foundation"],
    },
    {
        "id": "christianity",
        "name": "Christianity",
        "families": ["Catholic", "Eastern Orthodox", "Oriental Orthodox", "Protestant traditions", "Church of the East"],
        "primary_text_families": ["Bible canon and editions", "deuterocanonical books where applicable", "early church writings"],
        "handling": "Record canon, denomination, translation, edition, and copyright license. Never silently treat one canon or translation as universal.",
        "sources": ["api-bible"],
    },
    {
        "id": "judaism",
        "name": "Judaism",
        "families": ["Orthodox", "Conservative/Masorti", "Reform", "Reconstructionist", "other Jewish traditions"],
        "primary_text_families": ["Tanakh", "Mishnah", "Talmud", "Midrash", "Halakhic literature"],
        "handling": "Distinguish Tanakh text from rabbinic interpretation, legal discussion, and later commentary; preserve Hebrew/Aramaic references and edition metadata.",
        "sources": ["sefaria"],
    },
    {
        "id": "hinduism",
        "name": "Hindu traditions",
        "families": ["Vaishnava", "Shaiva", "Shakta", "Smarta", "Vedanta schools", "other sampradayas"],
        "primary_text_families": ["Vedas", "Upanishads", "Bhagavad Gita", "Itihasa", "Puranas", "Agamas"],
        "handling": "Record sampradaya, philosophical school, textual layer, language, recension, and translator; do not flatten diverse traditions into one doctrine.",
        "sources": [],
    },
    {
        "id": "buddhism",
        "name": "Buddhism",
        "families": ["Theravada", "Mahayana", "Vajrayana", "regional lineages"],
        "primary_text_families": ["Pali Tipitaka", "Chinese Buddhist canon", "Tibetan Kangyur and Tengyur", "Mahayana sutras"],
        "handling": "Record vehicle, lineage, canon, source language, recension, and translator. Distinguish canonical text from commentaries and modern teachings.",
        "sources": [],
    },
    {
        "id": "sikhism",
        "name": "Sikhism",
        "families": ["Sikh Panth and its interpretive traditions"],
        "primary_text_families": ["Guru Granth Sahib", "Dasam Granth (with attribution/context clearly stated)", "historical rahit literature"],
        "handling": "Preserve Gurmukhi, ang/page references, transliteration, translation, and attribution debates; do not merge disputed corpora into the Guru Granth Sahib.",
        "sources": [],
    },
    {
        "id": "jainism",
        "name": "Jainism",
        "families": ["Shvetambara", "Digambara", "other lineages"],
        "primary_text_families": ["Agamas and Āgama traditions", "Siddhanta", "commentarial literature"],
        "handling": "Identify sectarian canon differences, Prakrit/Sanskrit source, recension, and commentary lineage.",
        "sources": [],
    },
    {
        "id": "bahai",
        "name": "Bahá’í Faith",
        "families": ["Bahá’í community and authoritative institutions"],
        "primary_text_families": ["Writings of Bahá’u’lláh", "Writings of the Báb", "authoritative interpretations and guidance"],
        "handling": "Distinguish scripture, authorized interpretation, institutional guidance, and secondary scholarship; verify authorized translations and attribution.",
        "sources": [],
    },
    {
        "id": "zoroastrianism",
        "name": "Zoroastrianism",
        "families": ["Parsi", "Iranian Zoroastrian", "historical and scholarly traditions"],
        "primary_text_families": ["Avesta", "Gathas", "Pahlavi literature"],
        "handling": "Keep Avestan text, translations, Pahlavi interpretation, ritual practice, and modern community perspectives distinct.",
        "sources": [],
    },
    {
        "id": "daoism",
        "name": "Daoism",
        "families": ["Quanzhen", "Zhengyi", "philosophical and religious lineages"],
        "primary_text_families": ["Dao De Jing", "Zhuangzi", "Daozang and lineage texts"],
        "handling": "Distinguish received text, historical recension, religious lineage, and modern philosophical interpretation.",
        "sources": [],
    },
    {
        "id": "confucianism",
        "name": "Confucian traditions",
        "families": ["Classical", "Neo-Confucian", "modern schools"],
        "primary_text_families": ["Four Books", "Five Classics", "commentarial traditions"],
        "handling": "Identify classical text, commentary tradition, historical period, and whether a source is ethical, ritual, political, or religious.",
        "sources": [],
    },
    {
        "id": "shinto",
        "name": "Shinto",
        "families": ["Shrine Shinto", "sect Shinto", "local and regional traditions"],
        "primary_text_families": ["Kojiki", "Nihon Shoki", "norito and shrine materials"],
        "handling": "Respect local practice and living communities; distinguish mytho-historical chronicles, liturgy, shrine teaching, and academic interpretation.",
        "sources": [],
    },
    {
        "id": "indigenous",
        "name": "Indigenous and traditional religions",
        "families": ["Community-specific traditions; no single umbrella doctrine"],
        "primary_text_families": ["Publicly authorized oral histories, community publications, and approved educational materials"],
        "handling": "Use only material explicitly made public by the relevant community or authorized custodians. Never scrape, infer, expose, or reproduce restricted, ceremonial, or sacred knowledge.",
        "sources": [],
    },
]

SOURCES = [
    {
        "id": "quran-foundation",
        "traditions": ["islam"],
        "name": "Quran Foundation Content APIs",
        "status": "integration_requires_server_credentials",
        "documentation": "https://api-docs.quran.com/docs/api-reference/",
        "capabilities": ["Qur'an text", "translations", "tafsir", "search", "recitations"],
        "auth": "Backend-only OAuth2 client credentials; never expose client_secret to browser/mobile.",
        "policy": "Preserve source text; display version and attribution; honor content usage requirements.",
    },
    {
        "id": "api-bible",
        "traditions": ["christianity"],
        "name": "API.Bible",
        "status": "integration_requires_account_and_translation_license_review",
        "documentation": "https://docs.api.bible/",
        "capabilities": ["Bible editions", "translation metadata", "scripture text"],
        "auth": "Server-side API credentials; never expose secret in browser/mobile.",
        "policy": "Check the exact translation license and commercial status before retrieval or display; prefer verified open-access editions for a no-cost deployment.",
    },
    {
        "id": "sefaria",
        "traditions": ["judaism"],
        "name": "Sefaria API",
        "status": "documented_public_read_api_not_yet_integrated",
        "documentation": "https://developers.sefaria.org/reference/getting-started",
        "capabilities": ["Jewish texts", "versions", "translations", "related sources", "text references"],
        "auth": "Documented read endpoints do not require API credentials.",
        "policy": "Preserve edition/version metadata and source references; review each text's reuse terms before caching or redistribution.",
    },
]

@router.get("/traditions")
async def list_traditions() -> dict:
    """Return a stable, read-only catalogue; no scripture text is fetched."""
    return {"catalogue_version": 1, "scope": "metadata_only", "traditions": deepcopy(TRADITIONS)}

@router.get("/sources")
async def list_sources() -> dict:
    """Return provider readiness and provenance policy, not provider content."""
    return {"catalogue_version": 1, "scope": "metadata_only", "sources": deepcopy(SOURCES)}

@router.get("/status")
async def status() -> dict:
    return {
        "service": "nexus-interfaith-source-catalogue",
        "status": "catalogue_available",
        "scripture_retrieval": "not_yet_integrated",
        "interpretive_authority": "none",
        "public_data_only": True,
    }

def register(app: FastapiApp) -> None:
    app.include_router(router)


# Keep the type import local to avoid a broad runtime dependency in pure tests.
from fastapi import FastAPI as FastapiApp
