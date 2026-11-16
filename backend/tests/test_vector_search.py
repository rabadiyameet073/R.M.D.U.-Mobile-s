"""Vector helpers used by semantic search (audit finding P5)."""

from __future__ import annotations

import math

from services.vector_search import (
    cosine_similarity,
    parse_vector,
    vector_literal,
)


def test_vector_literal_is_pgvector_text():
    literal = vector_literal([0.5, -1.0, 0.0])
    assert literal == "[0.50000000,-1.00000000,0.00000000]"


def test_vector_literal_round_trips_through_the_reader():
    vector = [0.123456789, -0.5, 1.0]
    parsed = parse_vector(vector_literal(vector))
    assert parsed is not None
    assert len(parsed) == 3
    assert math.isclose(parsed[0], vector[0], abs_tol=1e-6)
    assert math.isclose(parsed[1], vector[1], abs_tol=1e-6)


def test_parse_vector_accepts_a_list_and_rejects_junk():
    assert parse_vector([1, 2]) == [1.0, 2.0]
    assert parse_vector(None) is None
    assert parse_vector("[]") is None
    assert parse_vector("not-a-vector") is None
    assert parse_vector(7) is None


def test_cosine_similarity_of_identical_vectors_is_one():
    assert math.isclose(cosine_similarity([1.0, 2.0, 3.0], [1.0, 2.0, 3.0]), 1.0)


def test_cosine_similarity_of_orthogonal_vectors_is_zero():
    assert math.isclose(cosine_similarity([1.0, 0.0], [0.0, 1.0]), 0.0)


def test_cosine_similarity_is_zero_for_mismatched_or_empty_vectors():
    assert cosine_similarity([1.0], [1.0, 2.0]) == 0.0
    assert cosine_similarity([], [1.0]) == 0.0
    assert cosine_similarity([0.0, 0.0], [1.0, 1.0]) == 0.0
