"""Unit tests for RMDU Assistant advisor service."""

from unittest.mock import AsyncMock, patch
import pytest

from core.db import DataAccessError
from schemas.ai import AdvisorChatRequest, AdvisorFilters
from services import advisor_service


@pytest.fixture
def mock_candidates():
    return [
        {
            "device": {
                "id": "11111111-1111-1111-1111-111111111111",
                "brand_id": "b1",
                "name": "Phone One",
                "slug": "phone-one",
                "price": 19999.0,
                "is_active": True,
                "specs": {
                    "processor_name": "Snapdragon 7 Gen 3",
                    "refresh_rate_hz": 120,
                    "battery_mah": 5000,
                    "charging_watt": 67,
                    "camera_primary_mp": 50,
                    "has_ois": True,
                },
                "scores": {"overall_score": 85.0, "value_score": 8.8},
            },
            "match_score": 90.0,
        },
        {
            "device": {
                "id": "22222222-2222-2222-2222-222222222222",
                "brand_id": "b1",
                "name": "Phone Two",
                "slug": "phone-two",
                "price": 18999.0,
                "is_active": True,
                "specs": {
                    "processor_name": "Dimensity 7200",
                    "refresh_rate_hz": 120,
                    "battery_mah": 5000,
                    "charging_watt": 45,
                    "camera_primary_mp": 50,
                    "has_ois": False,
                },
                "scores": {"overall_score": 82.0, "value_score": 8.5},
            },
            "match_score": 85.0,
        },
    ]


@pytest.mark.asyncio
async def test_hard_budget_and_is_active_filters_hold(mock_candidates):
    # Add an inactive phone and an over-budget phone into recommendations
    extra_recs = [
        *mock_candidates,
        {
            "device": {
                "id": "33333333-3333-3333-3333-333333333333",
                "brand_id": "b1",
                "name": "Phone Inactive",
                "slug": "phone-inactive",
                "price": 15000.0,
                "is_active": False,
            },
            "match_score": 95.0,
        },
        {
            "device": {
                "id": "44444444-4444-4444-4444-444444444444",
                "brand_id": "b1",
                "name": "Phone Over Budget",
                "slug": "phone-over-budget",
                "price": 35000.0,
                "is_active": True,
            },
            "match_score": 99.0,
        },
    ]

    req = AdvisorChatRequest(
        message="best gaming phone under 20k",
        ui_filters=AdvisorFilters(budget_max=20000, category="gaming"),
    )

    with patch("services.advisor_service.recommend", AsyncMock(return_value={"recommendations": extra_recs})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=None)):  # fallback to template

        res = await advisor_service.chat_advisor(req)

        # Must only pick active phones <= 20000
        assert len(res.picks) == 2
        for pick in res.picks:
            assert pick.device.is_active is True
            assert pick.device.price <= 20000.0
            assert pick.device.slug in ("phone-one", "phone-two")
        assert res.degraded is True


@pytest.mark.asyncio
async def test_stretch_band_only_when_main_list_is_empty():
    req = AdvisorChatRequest(
        message="gaming phone under 15k",
        ui_filters=AdvisorFilters(budget_max=15000, category="gaming"),
    )

    stretch_device = {
        "id": "55555555-5555-5555-5555-555555555555",
        "brand_id": "b1",
        "name": "Phone Stretch",
        "slug": "phone-stretch",
        "price": 16000.0,  # 15k + 6.6% <= 10% stretch
        "is_active": True,
        "specs": {"processor_name": "Dimensity 6080"},
        "scores": {"overall_score": 75.0, "value_score": 8.0},
    }

    # First call (<= 15k) returns empty, second call (stretch <= 16.5k) returns stretch phone
    async def mock_recommend(r, **kwargs):
        if r.budget_max <= 15000:
            return {"recommendations": []}
        return {"recommendations": [{"device": stretch_device, "match_score": 80.0}]}

    with patch("services.advisor_service.recommend", side_effect=mock_recommend), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=None)):

        res = await advisor_service.chat_advisor(req)
        assert len(res.picks) == 1
        assert res.picks[0].device.slug == "phone-stretch"
        assert res.picks[0].over_budget is True


@pytest.mark.asyncio
async def test_provider_returns_none_uses_degraded_template(mock_candidates):
    req = AdvisorChatRequest(
        message="gaming phone under 20k",
        ui_filters=AdvisorFilters(budget_max=20000, category="gaming"),
    )

    with patch("services.advisor_service.recommend", AsyncMock(return_value={"recommendations": mock_candidates})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=None)):

        res = await advisor_service.chat_advisor(req)
        assert res.degraded is True
        assert len(res.picks) > 0
        assert "Gaming Guru" in res.reply


@pytest.mark.asyncio
async def test_invalid_model_json_uses_degraded_template(mock_candidates):
    req = AdvisorChatRequest(
        message="gaming phone under 20k",
        ui_filters=AdvisorFilters(budget_max=20000, category="gaming"),
    )

    # Output with fabricated slug
    invalid_llm = {
        "reply": "Here is an unverified phone.",
        "picks": [{"slug": "fake-slug-xyz", "role": "best", "reason": "Reason", "trade_off": ""}],
    }

    with patch("services.advisor_service.recommend", AsyncMock(return_value={"recommendations": mock_candidates})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=invalid_llm)):

        res = await advisor_service.chat_advisor(req)
        assert res.degraded is True
        # Slugs must be approved candidates
        for pick in res.picks:
            assert pick.device.slug in ("phone-one", "phone-two")


@pytest.mark.asyncio
async def test_persistence_data_access_error_does_not_fail():
    req = AdvisorChatRequest(
        message="gaming phone under 20k",
        ui_filters=AdvisorFilters(budget_max=20000, category="gaming"),
    )

    with patch("services.advisor_service.recommend", AsyncMock(return_value={"recommendations": []})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("core.db.db.insert", AsyncMock(side_effect=DataAccessError(500, "db error"))), \
         patch("core.db.db.update", AsyncMock(side_effect=DataAccessError(500, "db error"))):

        # Should not raise exception because _save_turn_best_effort catches DataAccessError
        res = await advisor_service.chat_advisor(req)
        assert res.no_match is True
        assert res.session_token == "tok123"



@pytest.mark.asyncio
async def test_no_second_llm_call_when_needs_set_or_no_match():
    # 1. Missing budget
    req_needs = AdvisorChatRequest(message="battery phone chahiye")

    mock_llm = AsyncMock()
    with patch("services.advisor_service.chat_json", mock_llm), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok123", "sess123", []))), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()):

        res = await advisor_service.chat_advisor(req_needs)
        assert res.needs == "budget"
        assert len(res.picks) == 0
        # If call 1 intent was run or rule fallback, call 2 explanation was definitely NOT run
        assert mock_llm.call_count <= 1


@pytest.mark.asyncio
async def test_advisor_manual_vs_auto_ranking_mode():
    from types import SimpleNamespace

    realme = {
        "id": "8adba245-316a-49eb-98d9-d152131c33c0",
        "brand_id": "b-realme",
        "name": "Realme GT 8 Pro",
        "slug": "realme-gt-8-pro",
        "price": 72999.0,
        "is_active": True,
        "specs": {"processor_name": "Snapdragon 8 Elite Gen 5", "refresh_rate_hz": 144},
        "scores": {"overall_score": 93.7, "performance_score": 95.72, "value_score": 92.64},
    }
    iqoo = {
        "id": "31e50652-14e7-4d31-90b4-72a3fa4fc815",
        "brand_id": "b-iqoo",
        "name": "iQOO 15",
        "slug": "iqoo-15",
        "price": 85999.0,
        "is_active": True,
        "specs": {"processor_name": "Snapdragon 8 Elite Gen 5", "refresh_rate_hz": 144},
        "scores": {"overall_score": 91.24, "performance_score": 94.51, "value_score": 87.43},
    }
    recs = [
        {"device": dict(realme), "match_score": 93.63},
        {"device": dict(iqoo), "match_score": 91.84},
    ]

    async def fake_select_one(table, **kwargs):
        if table == "categories":
            return {"id": "cat-gaming"}
        return None

    async def fake_select(table, **kwargs):
        if table == "vw_category_device_ranks":
            return SimpleNamespace(
                rows=[
                    {"device_id": iqoo["id"], "manual_rank": 1},
                    {"device_id": realme["id"], "manual_rank": 4},
                ]
            )
        return SimpleNamespace(rows=[])

    # 1. Default auto mode: Realme wins on real score
    auto_req = AdvisorChatRequest(
        message="best gaming phone above 50000",
        ui_filters=AdvisorFilters(budget_min=50000, budget_max=150000, category="gaming", ranking_mode="auto"),
    )
    with patch("services.advisor_service.recommend", AsyncMock(return_value={"items": [dict(x) for x in recs]})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok1", "s1", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=None)):
        auto_res = await advisor_service.chat_advisor(auto_req)
        assert auto_res.filters.ranking_mode == "auto"
        assert [p.device.slug for p in auto_res.picks] == ["realme-gt-8-pro", "iqoo-15"]

    # 2. Manual mode: iQOO (#1 manual_rank) surfaces first ahead of Realme (#4 manual_rank)
    manual_req = AdvisorChatRequest(
        message="best gaming phone above 50000",
        ui_filters=AdvisorFilters(budget_min=50000, budget_max=150000, category="gaming", ranking_mode="manual"),
    )
    with patch("services.advisor_service.recommend", AsyncMock(return_value={"items": [dict(x) for x in recs]})), \
         patch("services.advisor_service._get_or_create_session", AsyncMock(return_value=("tok2", "s2", []))), \
         patch("services.advisor_service._enrich_candidates", AsyncMock()), \
         patch("services.advisor_service._save_turn_best_effort", AsyncMock()), \
         patch("services.advisor_service.chat_json", AsyncMock(return_value=None)), \
         patch("core.db.db.select_one", side_effect=fake_select_one), \
         patch("core.db.db.select", side_effect=fake_select):
        manual_res = await advisor_service.chat_advisor(manual_req)
        assert manual_res.filters.ranking_mode == "manual"
        assert [p.device.slug for p in manual_res.picks] == ["iqoo-15", "realme-gt-8-pro"]
        assert "Manual rank #1" in manual_res.picks[0].reason
